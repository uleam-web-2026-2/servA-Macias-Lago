package misiones

import (
	"context"
	"fmt"
	"strings"
)

func estadoPagoDesdeCobro(estadoCobro string) string {
	switch strings.ToLower(strings.TrimSpace(estadoCobro)) {
	case PagoColaAprobado:
		return "completado"
	case PagoColaRechazado:
		return "rechazado"
	default:
		return ""
	}
}

func (s *Servicio) resumenSolicitud(ctx context.Context, pagoID uint, usuarioID uint, esAdmin bool) (SolicitudPago, error) {
	if pagoID == 0 {
		return SolicitudPago{}, fmt.Errorf("id de pago invalido")
	}
	return s.VerPago(ctx, pagoID, usuarioID, esAdmin)
}