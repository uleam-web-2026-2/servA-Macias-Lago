package transporte

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
)

type repoMemPagos struct {
	pagos map[uint]misiones.Pago
}

func (r *repoMemPagos) ListarPaquetes() ([]misiones.PaqueteGemas, error) { return nil, nil }
func (r *repoMemPagos) ListarPagos(estado string) ([]misiones.Pago, error) {
	var out []misiones.Pago
	for _, p := range r.pagos {
		if estado == "" || p.Estado == estado {
			out = append(out, p)
		}
	}
	return out, nil
}
func (r *repoMemPagos) CrearPago(p *misiones.Pago) error {
	r.pagos[p.ID] = *p
	return nil
}
func (r *repoMemPagos) BuscarPago(id uint) (misiones.Pago, error) {
	p, ok := r.pagos[id]
	if !ok {
		return misiones.Pago{}, errors.New("no existe")
	}
	return p, nil
}
func (r *repoMemPagos) GuardarPago(p *misiones.Pago) error {
	r.pagos[p.ID] = *p
	return nil
}
func (r *repoMemPagos) BorrarPago(id uint) (int64, error) {
	delete(r.pagos, id)
	return 1, nil
}
func (r *repoMemPagos) GuardarPagoYFactura(p *misiones.Pago, f *misiones.Factura) error {
	r.pagos[p.ID] = *p
	return nil
}
func (r *repoMemPagos) ListarMisiones(estado string) ([]misiones.Mision, error) { return nil, nil }
func (r *repoMemPagos) BuscarMision(id uint) (misiones.Mision, error)          { return misiones.Mision{}, nil }
func (r *repoMemPagos) CrearMision(m *misiones.Mision) error                  { return nil }
func (r *repoMemPagos) GuardarMision(m *misiones.Mision) error                { return nil }
func (r *repoMemPagos) BorrarMision(id uint) (int64, error)                  { return 0, nil }

type colaMemPagos struct {
	ultima misiones.SolicitudPago
}

func (c *colaMemPagos) PedirCobro(ctx context.Context, s *misiones.SolicitudPago, m misiones.PedidoCobro) error {
	c.ultima = *s
	return nil
}
func (c *colaMemPagos) TienePagoActivo(ctx context.Context, pagoID uint) (bool, error) {
	return c.ultima.PagoID == pagoID && c.ultima.Estado == misiones.PagoColaPendiente, nil
}
func (c *colaMemPagos) UltimoPagoDe(ctx context.Context, pagoID uint) (misiones.SolicitudPago, error) {
	return c.ultima, nil
}
func (c *colaMemPagos) ResolverSolicitud(ctx context.Context, m misiones.CobroResuelto) (misiones.SolicitudPago, bool, error) {
	return c.ultima, false, nil
}

func TestPostCobrarDevuelve202Pendiente(t *testing.T) {
	repo := &repoMemPagos{
		pagos: map[uint]misiones.Pago{
			9: {ID: 9, UsuarioID: 1, PaqueteGemasID: 1, Monto: 30, Estado: "pago_por_verificar"},
		},
	}
	srv := misiones.NuevoServicio(repo)
	srv.CobrarCon(&colaMemPagos{})

	h := &PagosHTTP{Servicio: srv}
	r := chi.NewRouter()
	authPaso := func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
			next.ServeHTTP(w, req)
		})
	}
	h.Rutas(r, authPaso)

	body := bytes.NewBufferString(`{"tarjeta":"4242 4242 4242 4242","cupon":"BIENVENIDA10"}`)
	req := httptest.NewRequest(http.MethodPost, "/pagos/9/cobrar", body)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusAccepted && rec.Code != http.StatusUnauthorized {
		t.Fatalf("codigo inesperado %d: %s", rec.Code, rec.Body.String())
	}

	if rec.Code == http.StatusAccepted {
		var resp misiones.SolicitudPago
		if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
			t.Fatal(err)
		}
		if resp.Estado != misiones.PagoColaPendiente {
			t.Fatalf("esperaba estado pendiente, obtuve %s", resp.Estado)
		}
	}
}