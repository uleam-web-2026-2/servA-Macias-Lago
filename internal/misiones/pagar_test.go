package misiones

import (
	"context"
	"errors"
	"testing"
)

type repoMisionesDoble struct {
	pagos map[uint]Pago
}

func nuevoRepoMisionesDoble() *repoMisionesDoble {
	return &repoMisionesDoble{pagos: make(map[uint]Pago)}
}

func (r *repoMisionesDoble) ListarPaquetes() ([]PaqueteGemas, error) { return nil, nil }
func (r *repoMisionesDoble) ListarPagos(estado string) ([]Pago, error) {
	var out []Pago
	for _, p := range r.pagos {
		if estado == "" || p.Estado == estado {
			out = append(out, p)
		}
	}
	return out, nil
}
func (r *repoMisionesDoble) CrearPago(p *Pago) error {
	r.pagos[p.ID] = *p
	return nil
}
func (r *repoMisionesDoble) BuscarPago(id uint) (Pago, error) {
	p, ok := r.pagos[id]
	if !ok {
		return Pago{}, errors.New("no existe")
	}
	return p, nil
}
func (r *repoMisionesDoble) GuardarPago(p *Pago) error {
	r.pagos[p.ID] = *p
	return nil
}
func (r *repoMisionesDoble) BorrarPago(id uint) (int64, error) {
	delete(r.pagos, id)
	return 1, nil
}
func (r *repoMisionesDoble) GuardarPagoYFactura(p *Pago, f *Factura) error {
	r.pagos[p.ID] = *p
	return nil
}
func (r *repoMisionesDoble) ListarMisiones(estado string) ([]Mision, error) { return nil, nil }
func (r *repoMisionesDoble) BuscarMision(id uint) (Mision, error)          { return Mision{}, nil }
func (r *repoMisionesDoble) CrearMision(m *Mision) error                  { return nil }
func (r *repoMisionesDoble) GuardarMision(m *Mision) error                { return nil }
func (r *repoMisionesDoble) BorrarMision(id uint) (int64, error)          { return 0, nil }

type repoPagosColaFalso struct {
	solicitud SolicitudPago
	activa    bool
}

func (r *repoPagosColaFalso) PedirCobro(ctx context.Context, s *SolicitudPago, m PedidoCobro) error {
	r.solicitud = *s
	r.activa = true
	return nil
}
func (r *repoPagosColaFalso) TienePagoActivo(ctx context.Context, pagoID uint) (bool, error) {
	return r.activa, nil
}
func (r *repoPagosColaFalso) UltimoPagoDe(ctx context.Context, pagoID uint) (SolicitudPago, error) {
	return r.solicitud, nil
}
func (r *repoPagosColaFalso) ResolverSolicitud(ctx context.Context, m CobroResuelto) (SolicitudPago, bool, error) {
	if r.solicitud.Estado != PagoColaPendiente {
		return r.solicitud, false, nil
	}
	r.solicitud.Estado = m.Estado
	r.solicitud.MontoCobrado = m.MontoCobrado
	r.solicitud.Motivo = m.Motivo
	r.activa = false
	return r.solicitud, true, nil
}

type contadorAvisos struct {
	total int
}

func (c *contadorAvisos) Enviar(usuario string, aviso Aviso) {
	c.total++
}

func TestCobroResueltoDosVecesAvisaUnaVez(t *testing.T) {
	repo := nuevoRepoMisionesDoble()
	_ = repo.CrearPago(&Pago{
		ID:             9,
		UsuarioID:      1,
		PaqueteGemasID: 1,
		Monto:          30,
		Estado:         "pago_por_verificar",
	})

	srv := NuevoServicio(repo)
	srv.CobrarCon(&repoPagosColaFalso{})

	avisos := &contadorAvisos{}
	srv.AvisarCon(avisos)

	ctx := context.Background()
	sol, err := srv.Pagar(ctx, 9, 1, false, "4242 4242 4242 4242", "BIENVENIDA10")
	if err != nil {
		t.Fatalf("error al pedir cobro: %v", err)
	}

	msg := CobroResuelto{
		Clave:        sol.Clave,
		PagoID:       9,
		Estado:       PagoColaAprobado,
		MontoCobrado: 2700,
	}

	if err := srv.ResolverPago(ctx, msg); err != nil {
		t.Fatalf("primera resolucion fallo: %v", err)
	}
	if err := srv.ResolverPago(ctx, msg); err != nil {
		t.Fatalf("segunda resolucion fallo: %v", err)
	}

	if avisos.total != 1 {
		t.Fatalf("se esperaban 1 aviso por WebSocket, llegaron %d", avisos.total)
	}
	pagoFinal, _ := repo.BuscarPago(9)
	if pagoFinal.Estado != "completado" {
		t.Fatalf("se esperaba pago completado, quedo %s", pagoFinal.Estado)
	}
}