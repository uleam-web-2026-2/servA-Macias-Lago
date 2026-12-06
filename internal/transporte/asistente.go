package transporte

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/httprate"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/asistente"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/respuesta"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

type Asistente struct {
	Asistente *asistente.Asistente
	Limite    int
}

func (m *Asistente) Rutas(r chi.Router, tokens *sesion.Tokens) {
	porHora := httprate.Limit(m.Limite, time.Hour,
		httprate.WithKeyFuncs(porUsuario),
		httprate.WithLimitHandler(func(w http.ResponseWriter, r *http.Request) {
			respuesta.Error(w, http.StatusTooManyRequests,
				"Usó el asistente muchas veces en la última hora. Puede seguir llenando el formulario a mano.")
		}))
	r.With(tokens.Autenticar, porHora).Post("/pagos/interpretar", m.interpretar)
}

func porUsuario(r *http.Request) (string, error) {
	s, _ := sesion.De(r)
	return s.Nombre, nil
}

func (m *Asistente) interpretar(w http.ResponseWriter, r *http.Request) {
	var pedido struct {
		Texto string `json:"texto"`
	}
	if err := json.NewDecoder(r.Body).Decode(&pedido); err != nil {
		respuesta.Error(w, http.StatusBadRequest, "el cuerpo no es JSON válido")
		return
	}
	s, _ := sesion.De(r)
	inicio := time.Now()
	sug, err := m.Asistente.Interpretar(r.Context(), pedido.Texto)
	slog.Info("ia", "usuario", s.Nombre, "ms", time.Since(inicio).Milliseconds(), "resultado", resultadoIA(err))
	switch {
	case err == nil:
		respuesta.JSON(w, http.StatusOK, sug)
	case errors.Is(err, asistente.ErrFraseInvalida):
		respuesta.Error(w, http.StatusUnprocessableEntity, "Escriba qué paquete desea, en menos de 300 letras.")
	case errors.Is(err, asistente.ErrNoEntendio):
		respuesta.Error(w, http.StatusUnprocessableEntity,
			"No entendimos la frase. Pruebe con «quiero el cofre de 500 gemas», o llene el formulario.")
	case errors.Is(err, asistente.ErrNoDisponible):
		slog.Warn("ia no disponible", "detalle", err.Error())
		respuesta.Error(w, http.StatusServiceUnavailable,
			"El asistente no está disponible en este momento. Puede llenar el formulario a mano.")
	default:
		respuesta.Error(w, http.StatusInternalServerError, "no se pudo completar la operación")
	}
}

func resultadoIA(err error) string {
	if err == nil {
		return "ok"
	}
	return err.Error()
}
