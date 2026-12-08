package main

import (
	"context"
	"flag"
	"log"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/go-chi/httprate"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/asistente"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/authcorreo"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/cola"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/config"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/herramientas"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/modelos"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/transporte"
)

func obtenerOrigenFront() string {
	if o := os.Getenv("ORIGEN_PERMITIDO"); o != "" {
		return o
	}
	return "http://localhost:5173"
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))

	migrar := flag.Bool("migrar", false, "ejecuta migraciones y semillas")
	flag.Parse()

	cfg, err := config.Cargar()
	if err != nil {
		log.Fatal("configuración: ", err)
	}

	db, err := gorm.Open(postgres.Open(cfg.DatabaseURL), &gorm.Config{})
	if err != nil {
		log.Fatal("no se pudo conectar: ", err)
	}

	if *migrar {
		if err := db.AutoMigrate(
			&misiones.Usuario{},
			&misiones.Mision{},
			&misiones.PaqueteGemas{},
			&misiones.Pago{},
			&misiones.Factura{},
			&misiones.ConsumoGemas{},
			&misiones.SolicitudPago{},
			&sesion.Usuario{},
		); err != nil {
			log.Fatal("no se pudo migrar: ", err)
		}

		if err := prepararColaSQL(db); err != nil {
			log.Fatal("no se pudo preparar esquema cola: ", err)
		}

		misiones.Sembrar(db)
		if err := sesion.Sembrar(db); err != nil {
			log.Fatal("no se pudieron sembrar los usuarios de sesión: ", err)
		}
		if err := authcorreo.VincularSemillas(db); err != nil {
			log.Fatal("no se pudieron vincular las semillas: ", err)
		}
		log.Println("migraciones y semillas completadas")
		return
	}

	r := chi.NewRouter()
	origenFront := obtenerOrigenFront()

	r.Use(cors.Handler(cors.Options{
		AllowedOrigins: []string{origenFront},
		AllowedMethods: []string{"GET", "POST", "PUT", "PATCH", "DELETE"},
		AllowedHeaders: []string{"Authorization", "Content-Type"},
		MaxAge:         300,
	}))
	r.Use(middleware.ClientIPFromRemoteAddr)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	r.Get("/salud", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})

	tokens := sesion.NuevosTokens(cfg.ClaveFirma)
	login := &sesion.Manejador{DB: db, Tokens: tokens}
	r.With(httprate.LimitBy(5, time.Minute, porIP)).Post("/login", login.Login)

	authCorreo := authcorreo.NuevoManejador(db, authcorreo.ConfigSMTP{
		Host: cfg.SMTPHost,
		Port: cfg.SMTPPort,
		User: cfg.SMTPUser,
		Pass: cfg.SMTPPass,
	}, cfg.TiempoEspera)
	r.Post("/api/auth/send-code", authCorreo.EnviarCodigo)
	r.Post("/api/auth/verify-code", authCorreo.VerificarCodigo)
	r.Post("/api/auth/register", authCorreo.Registrar)

	conexion, err := db.DB()
	if err != nil {
		log.Fatal("no se pudo obtener la conexión: ", err)
	}

	repoGorm := misiones.NuevoAlmacenGorm(db)
	repo := misiones.NuevoMisionesSqlc(repoGorm, conexion)
	servicio := misiones.NuevoServicio(repo)
	servicio.CobrarCon(&misiones.PagosAlmacen{DB: db})

	avisos := transporte.NuevosAvisos(tokens, origenFront)
	servicio.AvisarCon(avisos)

	(&misiones.Manejador{Servicio: servicio}).Rutas(r, tokens)
	(&transporte.PagosHTTP{Servicio: servicio}).Rutas(r, tokens.Autenticar)
	(&transporte.GraphQL{Servicio: servicio}).Rutas(r, tokens)
	r.Handle("/mcp", herramientas.Manejador(herramientas.Nuevo(servicio), tokens))
	r.Get("/ws", avisos.Conectar)

	if modeloIA, err := modelos.Elegir(os.Getenv); err == nil {
		asist := asistente.Nuevo(modeloIA, servicio.ListarPaquetes, 15*time.Second)
		(&transporte.Asistente{Asistente: asist, Limite: 20}).Rutas(r, tokens)
	} else {
		slog.Warn("asistente IA desactivado", "error", err)
	}

	go cola.Escuchar(context.Background(), conexion, misiones.TemaCobroResuelto, 2*time.Second, transporte.AtenderCobros(servicio))

	servidor := &http.Server{
		Addr:         ":" + cfg.Puerto,
		Handler:      r,
		ReadTimeout:  cfg.TiempoEspera,
		WriteTimeout: cfg.TiempoEspera,
	}

	log.Println("escuchando en el puerto", cfg.Puerto)
	log.Fatal(servidor.ListenAndServe())
}

func prepararColaSQL(db *gorm.DB) error {
	sqlStmt := `
CREATE SCHEMA IF NOT EXISTS cola;
CREATE TABLE IF NOT EXISTS cola.mensajes (
	id BIGSERIAL PRIMARY KEY,
	tema TEXT NOT NULL,
	cuerpo TEXT NOT NULL,
	creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
	procesado_en TIMESTAMPTZ
);
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'postgres') THEN
		GRANT USAGE ON SCHEMA cola TO postgres;
		GRANT SELECT, INSERT, UPDATE ON TABLE cola.mensajes TO postgres;
		GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA cola TO postgres;
	END IF;
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pagos_cola') THEN
		GRANT USAGE ON SCHEMA cola TO pagos_cola;
		GRANT SELECT, INSERT, UPDATE ON TABLE cola.mensajes TO pagos_cola;
		GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA cola TO pagos_cola;
	END IF;
END $$;
`

	return db.Exec(sqlStmt).Error
}

func porIP(r *http.Request) (string, error) {
	ip := middleware.GetClientIP(r.Context())
	return httprate.CanonicalizeIP(ip), nil
}
