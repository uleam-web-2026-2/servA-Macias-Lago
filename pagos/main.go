package main

import (
	"bufio"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	_ "github.com/jackc/pgx/v5/stdlib"
)

const (
	temaCobroPedido   = "cobro_pedido"
	temaCobroResuelto = "cobro_resuelto"

	estadoAprobado  = "aprobado"
	estadoRechazado = "rechazado"
)

type pedidoCobro struct {
	Clave   string `json:"clave"`
	PagoID  uint   `json:"pago_id"`
	Monto   int    `json:"monto"`
	Cupon   string `json:"cupon"`
	Tarjeta string `json:"tarjeta"`
}

type cobroResuelto struct {
	Clave        string `json:"clave"`
	PagoID       uint   `json:"pago_id"`
	Estado       string `json:"estado"`
	MontoCobrado int    `json:"monto_cobrado"`
	Motivo       string `json:"motivo"`
}

type mensajeCola struct {
	ID     int64
	Cuerpo string
}

type procesadorPagos struct {
	dbPagos *sql.DB
}

func cargarDotEnv(rutas ...string) {
	for _, ruta := range rutas {
		f, err := os.Open(ruta)
		if err != nil {
			continue
		}
		sc := bufio.NewScanner(f)
		for sc.Scan() {
			linea := strings.TrimSpace(sc.Text())
			if linea == "" || strings.HasPrefix(linea, "#") {
				continue
			}
			k, v, ok := strings.Cut(linea, "=")
			if !ok {
				continue
			}
			k = strings.TrimSpace(k)
			v = strings.Trim(strings.TrimSpace(v), `"'`)
			if k != "" && os.Getenv(k) == "" {
				_ = os.Setenv(k, v)
			}
		}
		_ = sc.Err()
		_ = f.Close()
	}
}

func asegurarEsquemaPagos(ctx context.Context, db *sql.DB) error {
	ddl, err := os.ReadFile("esquema.sql")
	if err != nil {
		return err
	}
	_, err = db.ExecContext(ctx, string(ddl))
	return err
}

func calcularCobro(p pedidoCobro) (estado string, montoCobrado int, motivo string) {
	tarjetaLimpia := strings.ReplaceAll(strings.TrimSpace(p.Tarjeta), " ", "")
	if p.Monto <= 0 {
		return estadoRechazado, 0, "monto invalido"
	}

	switch tarjetaLimpia {
	case "4000000000000002":
		return estadoRechazado, 0, "tarjeta rechazada"
	case "4242424242424242":
		// tarjeta de simulacion aprobada
	default:
		return estadoRechazado, 0, "solo tarjetas de simulacion"
	}

	final := p.Monto
	if strings.EqualFold(strings.TrimSpace(p.Cupon), "BIENVENIDA10") {
		final = final - (final * 10 / 100)
		if final < 1 {
			final = 1
		}
	}

	return estadoAprobado, final, "cobro procesado"
}

// procesarPedido es idempotente gracias a PRIMARY KEY en cobros.clave.
// Retorna (resuelto, yaProcesado, error).
func (pr *procesadorPagos) procesarPedido(ctx context.Context, p pedidoCobro) (cobroResuelto, bool, error) {
	if strings.TrimSpace(p.Clave) == "" {
		return cobroResuelto{}, false, errors.New("clave vacia")
	}

	tx, err := pr.dbPagos.BeginTx(ctx, nil)
	if err != nil {
		return cobroResuelto{}, false, err
	}
	defer func() { _ = tx.Rollback() }()

	estado, montoCobrado, motivo := calcularCobro(p)

	res, err := tx.ExecContext(ctx, `
		INSERT INTO cobros (clave, pago_id, monto, cupon, estado, monto_cobrado, motivo)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		ON CONFLICT (clave) DO NOTHING
	`, p.Clave, p.PagoID, p.Monto, p.Cupon, estado, montoCobrado, motivo)
	if err != nil {
		return cobroResuelto{}, false, err
	}

	filas, err := res.RowsAffected()
	if err != nil {
		return cobroResuelto{}, false, err
	}

	if filas == 0 {
		var existente cobroResuelto
		err := tx.QueryRowContext(ctx, `
			SELECT clave, pago_id, estado, monto_cobrado, motivo
			FROM cobros
			WHERE clave = $1
		`, p.Clave).Scan(&existente.Clave, &existente.PagoID, &existente.Estado, &existente.MontoCobrado, &existente.Motivo)
		if err != nil {
			return cobroResuelto{}, false, err
		}
		if err := tx.Commit(); err != nil {
			return cobroResuelto{}, false, err
		}
		return existente, true, nil
	}

	if err := tx.Commit(); err != nil {
		return cobroResuelto{}, false, err
	}

	return cobroResuelto{
		Clave:        p.Clave,
		PagoID:       p.PagoID,
		Estado:       estado,
		MontoCobrado: montoCobrado,
		Motivo:       motivo,
	}, false, nil
}

func procesarSiguienteMensaje(ctx context.Context, dbCola *sql.DB, proc *procesadorPagos) (bool, error) {
	tx, err := dbCola.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer func() { _ = tx.Rollback() }()

	var msg mensajeCola
	err = tx.QueryRowContext(ctx, `
		SELECT id, cuerpo
		FROM cola.mensajes
		WHERE tema = $1 AND procesado_en IS NULL
		ORDER BY id ASC
		FOR UPDATE SKIP LOCKED
		LIMIT 1
	`, temaCobroPedido).Scan(&msg.ID, &msg.Cuerpo)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}

	var pedido pedidoCobro
	if err := json.Unmarshal([]byte(msg.Cuerpo), &pedido); err != nil {
		slog.Warn("mensaje cobro_pedido invalido", "id", msg.ID, "error", err)
		if _, err := tx.ExecContext(ctx, `UPDATE cola.mensajes SET procesado_en = now() WHERE id = $1`, msg.ID); err != nil {
			return false, err
		}
		return true, tx.Commit()
	}

	res, duplicado, err := proc.procesarPedido(ctx, pedido)
	if err != nil {
		return false, err
	}
	if duplicado {
		slog.Info("cobro duplicado reemitido por idempotencia", "clave", pedido.Clave)
	}

	raw, err := json.Marshal(res)
	if err != nil {
		return false, err
	}
	if _, err := tx.ExecContext(ctx, `
		INSERT INTO cola.mensajes (tema, cuerpo)
		VALUES ($1, $2)
	`, temaCobroResuelto, string(raw)); err != nil {
		return false, err
	}

	if _, err := tx.ExecContext(ctx, `
		UPDATE cola.mensajes
		SET procesado_en = now()
		WHERE id = $1
	`, msg.ID); err != nil {
		return false, err
	}

	return true, tx.Commit()
}

func cicloCola(ctx context.Context, dbCola, dbPagos *sql.DB, intervalo time.Duration) {
	proc := &procesadorPagos{dbPagos: dbPagos}
	ticker := time.NewTicker(intervalo)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if _, err := procesarSiguienteMensaje(ctx, dbCola, proc); err != nil {
				slog.Error("error procesando cola de cobro_pedido", "error", err)
			}
		}
	}
}

func envOrDefault(clave, defecto string) string {
	if v := strings.TrimSpace(os.Getenv(clave)); v != "" {
		return v
	}
	return defecto
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	cargarDotEnv("../.env", ".env")

	urlPagos := envOrDefault("PAGOS_DATABASE_URL", "postgres://postgres:postgres@localhost:5433/pagos?sslmode=disable")
	urlCola := envOrDefault("COLA_DATABASE_URL", "postgres://pagos_cola:cola123@localhost:5433/doublelevel_db?sslmode=disable")
	puerto := envOrDefault("PAGOS_PUERTO", "8081")

	dbPagos, err := sql.Open("pgx", urlPagos)
	if err != nil {
		slog.Error("no se pudo abrir bd de pagos", "error", err)
		os.Exit(1)
	}
	defer dbPagos.Close()

	dbCola, err := sql.Open("pgx", urlCola)
	if err != nil {
		slog.Error("no se pudo abrir bd de cola", "error", err)
		os.Exit(1)
	}
	defer dbCola.Close()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	if err := asegurarEsquemaPagos(ctx, dbPagos); err != nil {
		slog.Error("no se pudo crear tabla cobros", "error", err)
		os.Exit(1)
	}

	go cicloCola(ctx, dbCola, dbPagos, 2*time.Second)

	r := chi.NewRouter()
	r.Get("/salud", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	srv := &http.Server{
		Addr:         ":" + puerto,
		Handler:      r,
		ReadTimeout:  5 * time.Second,
		WriteTimeout: 5 * time.Second,
	}

	slog.Info("microservicio de pagos iniciado", "puerto", puerto, "url_pagos_set", fmt.Sprintf("%t", urlPagos != ""))
	go func() {
		<-ctx.Done()
		_ = srv.Shutdown(context.Background())
	}()

	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		slog.Error("error en servidor http de pagos", "error", err)
		os.Exit(1)
	}
}
