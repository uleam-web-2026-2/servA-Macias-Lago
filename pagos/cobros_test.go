package main

import (
	"context"
	"database/sql"
	"os"
	"testing"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func TestMismoPagoDosVecesSeCobraUnaVez(t *testing.T) {
	dsn := os.Getenv("PAGOS_TEST_DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("PAGOS_DATABASE_URL")
	}
	if dsn == "" {
		t.Skip("define PAGOS_TEST_DATABASE_URL o PAGOS_DATABASE_URL para probar contra PostgreSQL")
	}

	db, err := sql.Open("pgx", dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()

	ctx := context.Background()
	if err := asegurarEsquemaPagos(ctx, db); err != nil {
		t.Fatal(err)
	}

	claveUnica := "test-idempotencia-pago-99"
	_, _ = db.ExecContext(ctx, `DELETE FROM cobros WHERE clave = $1`, claveUnica)
	defer func() {
		_, _ = db.ExecContext(ctx, `DELETE FROM cobros WHERE clave = $1`, claveUnica)
	}()

	proc := &procesadorPagos{dbPagos: db}
	pedido := pedidoCobro{
		Clave:   claveUnica,
		PagoID:  99,
		Monto:   2000,
		Cupon:   "BIENVENIDA10",
		Tarjeta: "4242 4242 4242 4242",
	}

	primero, dup1, err := proc.procesarPedido(ctx, pedido)
	if err != nil {
		t.Fatalf("primer cobro falló: %v", err)
	}
	if dup1 {
		t.Fatalf("el primer cobro no debía marcarse como duplicado")
	}
	if primero.Estado != estadoAprobado || primero.MontoCobrado != 1800 {
		t.Fatalf("esperaba aprobado con 1800 centavos, obtuve %+v", primero)
	}

	segundo, dup2, err := proc.procesarPedido(ctx, pedido)
	if err != nil {
		t.Fatalf("segundo cobro falló: %v", err)
	}
	if !dup2 {
		t.Fatalf("el segundo cobro con la misma clave debía detectarse como duplicado")
	}
	if segundo.MontoCobrado != primero.MontoCobrado {
		t.Fatalf("monto inconsistente en reintento: %d vs %d", segundo.MontoCobrado, primero.MontoCobrado)
	}
}