package transporte

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/asistente"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

type modeloFijo struct{ tarda time.Duration }

func (m modeloFijo) Completar(ctx context.Context, _, _ string) (string, error) {
	select {
	case <-time.After(m.tarda):
	case <-ctx.Done():
		return "", ctx.Err()
	}
	return `{"entendido": true, "paquete_gemas_id": 1, "monto": 4.99}`, nil
}

var tokensPruebaIA = sesion.NuevosTokens("secreto-pruebas-ia")

func rutasDelAsistente(m asistente.Modelo, limite int) http.Handler {
	paquetes := func() ([]misiones.PaqueteGemas, error) {
		return []misiones.PaqueteGemas{{ID: 1, Nombre: "Cofre de 500 Gemas", Precio: 4.99, CantidadGemas: 500}}, nil
	}
	r := chi.NewRouter()
	(&Asistente{Asistente: asistente.Nuevo(m, paquetes, 300*time.Millisecond), Limite: limite}).Rutas(r, tokensPruebaIA)
	return r
}

func pedirAlAsistente(t *testing.T, h http.Handler, quien string) *httptest.ResponseRecorder {
	t.Helper()
	token, _ := tokensPruebaIA.Emitir(sesion.Usuario{ID: 1, Nombre: quien, Rol: sesion.RolJugador})
	p := httptest.NewRequest("POST", "/pagos/interpretar", strings.NewReader(`{"texto": "cofre de 500"}`))
	p.Header.Set("Authorization", "Bearer "+token)
	g := httptest.NewRecorder()
	h.ServeHTTP(g, p)
	return g
}

func TestPasadoElLimiteDeLaIA429PorUsuario(t *testing.T) {
	h := rutasDelAsistente(modeloFijo{}, 3)
	for i := 1; i <= 3; i++ {
		if g := pedirAlAsistente(t, h, "ana"); g.Code != http.StatusOK {
			t.Fatalf("llamada %d de ana: %d %s", i, g.Code, g.Body)
		}
	}
	if g := pedirAlAsistente(t, h, "ana"); g.Code != http.StatusTooManyRequests {
		t.Fatalf("la cuarta de ana tenía que dar 429 y dio %d", g.Code)
	}
	if g := pedirAlAsistente(t, h, "eva"); g.Code != http.StatusOK {
		t.Fatalf("eva: %d", g.Code)
	}
}

func TestConElModeloLentoRespondeATiempoConUnMensaje(t *testing.T) {
	h := rutasDelAsistente(modeloFijo{tarda: time.Minute}, 10)
	inicio := time.Now()
	g := pedirAlAsistente(t, h, "ana")
	if g.Code != http.StatusServiceUnavailable || !strings.Contains(g.Body.String(), "formulario a mano") {
		t.Fatalf("%d %s", g.Code, g.Body)
	}
	if time.Since(inicio) > 2*time.Second {
		t.Fatalf("tardó %v", time.Since(inicio))
	}
}

func TestElAsistenteSinTokenResponde401(t *testing.T) {
	g := httptest.NewRecorder()
	rutasDelAsistente(modeloFijo{}, 10).ServeHTTP(g, httptest.NewRequest("POST", "/pagos/interpretar", strings.NewReader(`{}`)))
	if g.Code != http.StatusUnauthorized {
		t.Fatalf("%d", g.Code)
	}
}
