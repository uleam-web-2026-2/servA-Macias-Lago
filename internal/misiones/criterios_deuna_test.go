package misiones

import (
	"errors"
	"testing"
	"time"
)

func TestCriterio2_SoloAdminConfirmaConComprobante(t *testing.T) {
	repo := nuevoRepoMisionesDoble()
	_ = repo.CrearPago(&Pago{ID: 10, UsuarioID: 1, PaqueteGemasID: 1, Monto: 4.99, Estado: "pago_por_verificar"})

	srv := NuevoServicio(repo)
	srv.ConPagosDirectos(&repoDirectosMem{})
	av := &avisadorFalso{}
	srv.AvisarCon(av)

	ana := Quien{UsuarioID: 1, Nombre: "ana", Administra: false}
	luis := Quien{UsuarioID: 2, Nombre: "luis", Administra: true}

	pd, err := srv.PagarConDeUna(ana, 10)
	if err != nil || pd.Referencia == "" || pd.Estado != DirectoPorConfirmar {
		t.Fatalf("pagar con DeUna: %+v, err=%v", pd, err)
	}
	// Jugador no puede confirmar -> ErrSinPermiso (403)
	if _, err := srv.ConfirmarPagoDirecto(ana, 10, "COMP-123"); !errors.Is(err, ErrSinPermiso) {
		t.Fatalf("ana no podía confirmar: %v", err)
	}
	// Admin sin comprobante -> ErrComprobanteRequerido
	if _, err := srv.ConfirmarPagoDirecto(luis, 10, ""); !errors.Is(err, ErrComprobanteRequerido) {
		t.Fatalf("DeUna exige comprobante: %v", err)
	}
	// Admin con comprobante -> pasa a completado y avisa por WebSocket
	if _, err := srv.ConfirmarPagoDirecto(luis, 10, "COMP-123"); err != nil {
		t.Fatalf("luis debía confirmar: %v", err)
	}
	p, _ := repo.BuscarPago(10)
	if p.Estado != "completado" || len(av.avisos) != 1 {
		t.Fatalf("estado=%s, avisos=%d", p.Estado, len(av.avisos))
	}
}

func TestCriterio4_YaPagadoNoSeVuelveAPagar(t *testing.T) {
	repo := nuevoRepoMisionesDoble()
	_ = repo.CrearPago(&Pago{ID: 11, UsuarioID: 1, PaqueteGemasID: 1, Monto: 9.99, Estado: "completado"})

	srv := NuevoServicio(repo)
	srv.ConPagosDirectos(&repoDirectosMem{})
	ana := Quien{UsuarioID: 1, Nombre: "ana", Administra: false}

	if _, err := srv.PagarConDeUna(ana, 11); !errors.Is(err, ErrYaPagado) {
		t.Fatalf("DeUna sobre pago completado: se esperaba ErrYaPagado, llegó %v", err)
	}
	if _, err := srv.PagarEnEfectivo(ana, 11); !errors.Is(err, ErrYaPagado) {
		t.Fatalf("efectivo sobre pago completado: se esperaba ErrYaPagado, llegó %v", err)
	}
}

func TestCriterio5_DeUnaSeVenceEn24Horas(t *testing.T) {
	repo := nuevoRepoMisionesDoble()
	_ = repo.CrearPago(&Pago{ID: 12, UsuarioID: 1, PaqueteGemasID: 1, Monto: 4.99, Estado: "pago_por_verificar"})

	relojActual := time.Date(2026, 12, 6, 10, 0, 0, 0, time.UTC)
	srv := NuevoServicio(repo)
	srv.ConPagosDirectos(&repoDirectosMem{})
	srv.ConReloj(func() time.Time { return relojActual })

	ana := Quien{UsuarioID: 1, Nombre: "ana", Administra: false}
	luis := Quien{UsuarioID: 2, Nombre: "luis", Administra: true}

	if _, err := srv.PagarConDeUna(ana, 12); err != nil {
		t.Fatal(err)
	}
	relojActual = relojActual.Add(24*time.Hour + time.Minute)
	if _, err := srv.ConfirmarPagoDirecto(luis, 12, "COMP-999"); !errors.Is(err, ErrPagoVencido) {
		t.Fatalf("se esperaba ErrPagoVencido tras 24h, llegó %v", err)
	}
	// Queda libre para pagarse otra vez
	if _, err := srv.PagarConDeUna(ana, 12); err != nil {
		t.Fatalf("debía quedar libre al vencer, pero dio: %v", err)
	}
}
