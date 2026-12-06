package misiones

import (
	"errors"
	"fmt"
)

type Quien struct {
	UsuarioID  uint
	Nombre     string
	Administra bool
}

var ErrSinPermiso = errors.New("sin permiso")

func (s *Servicio) ListarPagosPara(q Quien, estado string) ([]Pago, error) {
	pagos, err := s.repo.ListarPagos(estado)
	if err != nil || q.Administra {
		return pagos, err
	}
	var mios []Pago
	for _, p := range pagos {
		if p.UsuarioID == q.UsuarioID {
			mios = append(mios, p)
		}
	}
	return mios, nil
}

func (s *Servicio) VerPagoPara(q Quien, id uint) (Pago, error) {
	pago, err := s.repo.BuscarPago(id)
	if err != nil {
		return Pago{}, err
	}
	if !q.Administra && pago.UsuarioID != q.UsuarioID {
		return Pago{}, ErrNoEsSuya
	}
	return pago, nil
}

func (s *Servicio) CrearPagoPor(q Quien, peticion PagoPeticion) (Pago, error) {
	return s.CrearPago(q.UsuarioID, peticion)
}

func (s *Servicio) CambiarEstadoPagoPor(q Quien, id uint, nuevoEstado string) (Pago, error) {
	if !q.Administra {
		return Pago{}, fmt.Errorf("%w: solo quien administra cambia el estado", ErrSinPermiso)
	}
	return s.CambiarEstadoPago(id, nuevoEstado)
}
