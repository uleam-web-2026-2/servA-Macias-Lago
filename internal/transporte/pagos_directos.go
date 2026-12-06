package transporte

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/respuesta"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

type PagosDirectosHTTP struct {
	Servicio *misiones.Servicio
}

func (h *PagosDirectosHTTP) Rutas(r chi.Router, tokens *sesion.Tokens) {
	conSesion := r.With(tokens.Autenticar)
	conSesion.Post("/pagos/{id}/efectivo", h.pagarEfectivo)
	conSesion.Post("/pagos/{id}/deuna", h.pagarDeUna)
	conSesion.Post("/pagos/{id}/confirmar", h.confirmar)
}

func quienDirecto(r *http.Request) misiones.Quien {
	s, _ := sesion.De(r)
	return misiones.Quien{UsuarioID: s.UsuarioID, Nombre: s.Nombre, Administra: s.Administra()}
}

func (h *PagosDirectosHTTP) pagarEfectivo(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseUint(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id == 0 {
		respuesta.Error(w, http.StatusBadRequest, "id de pago invalido")
		return
	}
	pd, err := h.Servicio.PagarEnEfectivo(quienDirecto(r), uint(id))
	if err != nil {
		responderErrorDirecto(w, err)
		return
	}
	respuesta.JSON(w, http.StatusCreated, pd)
}

func (h *PagosDirectosHTTP) pagarDeUna(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseUint(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id == 0 {
		respuesta.Error(w, http.StatusBadRequest, "id de pago invalido")
		return
	}
	pd, err := h.Servicio.PagarConDeUna(quienDirecto(r), uint(id))
	if err != nil {
		responderErrorDirecto(w, err)
		return
	}
	respuesta.JSON(w, http.StatusCreated, pd)
}

func (h *PagosDirectosHTTP) confirmar(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseUint(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id == 0 {
		respuesta.Error(w, http.StatusBadRequest, "id de pago invalido")
		return
	}
	var req struct {
		Comprobante string `json:"comprobante"`
	}
	_ = json.NewDecoder(r.Body).Decode(&req)

	pd, err := h.Servicio.ConfirmarPagoDirecto(quienDirecto(r), uint(id), req.Comprobante)
	if err != nil {
		responderErrorDirecto(w, err)
		return
	}
	respuesta.JSON(w, http.StatusOK, pd)
}

func responderErrorDirecto(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, misiones.ErrSinPermiso), errors.Is(err, misiones.ErrNoEsSuya):
		respuesta.Error(w, http.StatusForbidden, err.Error())
	case errors.Is(err, misiones.ErrNoExiste):
		respuesta.Error(w, http.StatusNotFound, err.Error())
	case errors.Is(err, misiones.ErrYaPagado), errors.Is(err, misiones.ErrPagoAnulado),
		errors.Is(err, misiones.ErrPagoVencido), errors.Is(err, misiones.ErrPagoEnCurso):
		respuesta.Error(w, http.StatusConflict, err.Error())
	default:
		respuesta.Error(w, http.StatusUnprocessableEntity, err.Error())
	}
}
