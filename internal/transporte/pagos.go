package transporte

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/respuesta"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

type PagosHTTP struct {
	Servicio *misiones.Servicio
}

type peticionCobroHTTP struct {
	Tarjeta string `json:"tarjeta"`
	Cupon   string `json:"cupon"`
}

func (h *PagosHTTP) Rutas(r chi.Router, autenticar func(http.Handler) http.Handler) {
	r.Group(func(r chi.Router) {
		r.Use(autenticar)
		r.Post("/pagos/{id}/cobrar", h.pedirCobro)
		r.Get("/pagos/{id}/cobro", h.verCobro)
	})
}

func (h *PagosHTTP) pedirCobro(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseUint(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id == 0 {
		respuesta.Error(w, http.StatusBadRequest, "id de pago invalido")
		return
	}

	var req peticionCobroHTTP
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respuesta.Error(w, http.StatusBadRequest, "json invalido")
		return
	}

	s, ok := sesion.De(r)
	if !ok {
		respuesta.Error(w, http.StatusUnauthorized, "no autorizado")
		return
	}

	sol, err := h.Servicio.Pagar(r.Context(), uint(id), s.UsuarioID, s.Rol == "admin" || s.Rol == "dueno", req.Tarjeta, req.Cupon)
	if err != nil {
		switch {
		case errors.Is(err, misiones.ErrNoEsSuya):
			respuesta.Error(w, http.StatusForbidden, "no tienes permiso sobre este pago")
		case errors.Is(err, misiones.ErrPagoEnCurso):
			respuesta.Error(w, http.StatusConflict, "esta reserva o pago ya tiene un cobro pendiente o aprobado")
		case errors.Is(err, misiones.ErrTransicion), errors.Is(err, misiones.ErrEstadoInvalido):
			respuesta.Error(w, http.StatusUnprocessableEntity, "el estado actual no permite cobrar")
		default:
			respuesta.Error(w, http.StatusBadRequest, err.Error())
		}
		return
	}

	respuesta.JSON(w, http.StatusAccepted, sol)
}

func (h *PagosHTTP) verCobro(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseUint(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id == 0 {
		respuesta.Error(w, http.StatusBadRequest, "id de pago invalido")
		return
	}

	s, ok := sesion.De(r)
	if !ok {
		respuesta.Error(w, http.StatusUnauthorized, "no autorizado")
		return
	}

	sol, err := h.Servicio.VerPago(r.Context(), uint(id), s.UsuarioID, s.Rol == "admin" || s.Rol == "dueno")
	if err != nil {
		if errors.Is(err, misiones.ErrNoEsSuya) {
			respuesta.Error(w, http.StatusForbidden, "no tienes permiso sobre este pago")
			return
		}
		respuesta.Error(w, http.StatusNotFound, "cobro no encontrado")
		return
	}

	respuesta.JSON(w, http.StatusOK, sol)
}

func AtenderCobros(srv *misiones.Servicio) func(context.Context, []byte) error {
	return func(ctx context.Context, cuerpo []byte) error {
		var msg misiones.CobroResuelto
		if err := json.Unmarshal(cuerpo, &msg); err != nil {
			slog.Warn("mensaje cobro_resuelto roto, se descarta", "error", err)
			return nil
		}
		if msg.Clave == "" {
			slog.Warn("mensaje cobro_resuelto sin clave, se descarta")
			return nil
		}
		if err := srv.ResolverPago(ctx, msg); err != nil {
			return err
		}
		slog.Info("cobro_resuelto atendido", "clave", msg.Clave, "pago_id", msg.PagoID, "estado", msg.Estado)
		return nil
	}
}