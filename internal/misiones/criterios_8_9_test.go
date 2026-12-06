package misiones

import (
	"errors"
	"testing"
	"time"
)

type repoDirectosMem struct {
	lista []PagoDirecto
}

func (r *repoDirectosMem) CrearPagoDirecto(p *PagoDirecto) error {
	p.ID = uint(len(r.lista) + 1)
	r.lista = append(r.lista, *p)
	return nil
}

func (r *repoDirectosMem) UltimoPagoDirecto(pagoID uint) (PagoDirecto, error) {
	for i := len(r.lista) - 1; i >= 0; i-- {
		if r.lista[i].PagoID == pagoID {
			return r.lista[i], nil
		}
	}
	return PagoDirecto{}, ErrNoExiste
}

func (r *repoDirectosMem) GuardarPagoDirecto(p *PagoDirecto) error {
	for i := range r.lista {
		if r.lista[i].ID == p.ID {
			r.lista[i] = *p
			return nil
		}
	}
	return ErrNoExiste
}

func (r *repoDirectosMem) ListarPagosDirectos() ([]PagoDirecto, error) {
	return r.lista, nil
}

func TestCriterio8_EfectivoYVencimiento(t *testing.T) {
	repo := nuevoRepoMisionesDoble()
	_ = repo.CrearPago(&Pago{ID: 1, UsuarioID: 1, PaqueteGemasID: 1, Monto: 4.99, Estado: "pago_por_verificar"})
	_ = repo.CrearPago(&Pago{ID: 2, UsuarioID: 1, PaqueteGemasID: 1, Monto: 4.99, Estado: "pago_por_verificar"})

	relojActual := time.Date(2026, 12, 6, 10, 0, 0, 0, time.UTC)
	srv := NuevoServicio(repo)
	srv.ConPagosDirectos(&repoDirectosMem{})
	srv.ConReloj(func() time.Time { return relojActual })

	ana := Quien{UsuarioID: 1, Nombre: "ana", Administra: false}
	luis := Quien{UsuarioID: 2, Nombre: "luis", Administra: true}

	// 1. Pagar en efectivo y confirmar sin comprobante
	pd, err := srv.PagarEnEfectivo(ana, 1)
	if err != nil || pd.Estado != DirectoPorConfirmar {
		t.Fatalf("pagar en efectivo: %+v, err=%v", pd, err)
	}
	if _, err := srv.ConfirmarPagoDirecto(luis, 1, ""); err != nil {
		t.Fatalf("confirmar efectivo sin comprobante: %v", err)
	}
	p1, _ := repo.BuscarPago(1)
	if p1.Estado != "completado" {
		t.Fatalf("se esperaba completado, quedó %s", p1.Estado)
	}
	// Ya pagado no se vuelve a pagar
	if _, err := srv.PagarEnEfectivo(ana, 1); !errors.Is(err, ErrYaPagado) {
		t.Fatalf("se esperaba ErrYaPagado, llegó %v", err)
	}

	// 2. Vencimiento a las 2 horas sin esperar 2 horas
	if _, err := srv.PagarEnEfectivo(ana, 2); err != nil {
		t.Fatal(err)
	}
	relojActual = relojActual.Add(2*time.Hour + time.Minute)
	if _, err := srv.ConfirmarPagoDirecto(luis, 2, ""); !errors.Is(err, ErrPagoVencido) {
		t.Fatalf("se esperaba ErrPagoVencido, llegó %v", err)
	}
	// Al vencer, queda libre para pagarse otra vez
	if _, err := srv.PagarEnEfectivo(ana, 2); err != nil {
		t.Fatalf("debía quedar libre al vencer, pero dio: %v", err)
	}
}

func TestCriterio9_CancelarConPagoPorConfirmar(t *testing.T) {
	repo := nuevoRepoMisionesDoble()
	_ = repo.CrearPago(&Pago{ID: 3, UsuarioID: 1, PaqueteGemasID: 1, Monto: 9.99, Estado: "pago_por_verificar"})

	srv := NuevoServicio(repo)
	srv.ConPagosDirectos(&repoDirectosMem{})

	ana := Quien{UsuarioID: 1, Nombre: "ana", Administra: false}
	luis := Quien{UsuarioID: 2, Nombre: "luis", Administra: true}

	if _, err := srv.PagarEnEfectivo(ana, 3); err != nil {
		t.Fatal(err)
	}
	// Cancelar/rechazar mientras el pago está por confirmar
	if _, err := srv.CambiarEstadoPagoPor(luis, 3, "rechazado"); err != nil {
		t.Fatalf("cancelar registro: %v", err)
	}
	// Confirmar después debe fallar con ErrPagoAnulado (409) y el registro sigue rechazado
	if _, err := srv.ConfirmarPagoDirecto(luis, 3, ""); !errors.Is(err, ErrPagoAnulado) {
		t.Fatalf("se esperaba ErrPagoAnulado (409), llegó %v", err)
	}
	p3, _ := repo.BuscarPago(3)
	if p3.Estado != "rechazado" {
		t.Fatalf("el registro debía seguir rechazado, quedó %s", p3.Estado)
	}
}
