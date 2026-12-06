package misiones

import (
	"errors"
	"testing"
)

type repoDeDos struct {
	Repositorio
	todos []Pago
}

func (r *repoDeDos) ListarPagos(estado string) ([]Pago, error) {
	if estado == "" {
		return r.todos, nil
	}
	var out []Pago
	for _, p := range r.todos {
		if p.Estado == estado {
			out = append(out, p)
		}
	}
	return out, nil
}

func (r *repoDeDos) BuscarPago(id uint) (Pago, error) {
	for _, p := range r.todos {
		if p.ID == id {
			return p, nil
		}
	}
	return Pago{}, ErrNoExiste
}

func (r *repoDeDos) GuardarPago(p *Pago) error {
	for i := range r.todos {
		if r.todos[i].ID == p.ID {
			r.todos[i] = *p
			return nil
		}
	}
	return ErrNoExiste
}

func dosPagos() (*Servicio, *repoDeDos) {
	r := &repoDeDos{todos: []Pago{
		{ID: 1, UsuarioID: 1, PaqueteGemasID: 1, Monto: 4.99, Estado: "pendiente"},
		{ID: 2, UsuarioID: 2, PaqueteGemasID: 2, Monto: 9.99, Estado: "pendiente"},
	}}
	return NuevoServicio(r), r
}

var (
	anaQ  = Quien{UsuarioID: 1, Nombre: "ana", Administra: false}
	luisQ = Quien{UsuarioID: 2, Nombre: "luis", Administra: true}
)

func TestCadaQuienVeLoSuyo(t *testing.T) {
	s, _ := dosPagos()
	suyos, _ := s.ListarPagosPara(anaQ, "")
	todos, _ := s.ListarPagosPara(luisQ, "")
	if len(suyos) != 1 || suyos[0].UsuarioID != 1 || len(todos) != 2 {
		t.Fatalf("ana ve %v; luis ve %v", suyos, todos)
	}
	if _, err := s.VerPagoPara(anaQ, 2); !errors.Is(err, ErrNoEsSuya) {
		t.Fatalf("ana no tenía que ver el pago de eva: %v", err)
	}
}

func TestSoloQuienAdministraCambiaElEstado(t *testing.T) {
	s, r := dosPagos()
	if _, err := s.CambiarEstadoPagoPor(anaQ, 1, "pago_por_verificar"); !errors.Is(err, ErrSinPermiso) {
		t.Fatalf("ana: %v", err)
	}
	if r.todos[0].Estado != "pendiente" {
		t.Fatal("el pago cambió sin permiso")
	}
	if _, err := s.CambiarEstadoPagoPor(luisQ, 1, "pago_por_verificar"); err != nil {
		t.Fatalf("luis: %v", err)
	}
}
