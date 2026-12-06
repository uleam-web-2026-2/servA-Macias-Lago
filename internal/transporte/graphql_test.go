package transporte

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

func enrutadorGraphQL() (http.Handler, *sesion.Tokens) {
	tokens := sesion.NuevosTokens("secreto-pruebas-graphql")
	repo := &repoMemPagos{
		pagos: map[uint]misiones.Pago{
			1: {ID: 1, UsuarioID: 1, PaqueteGemasID: 1, Monto: 4.99, Estado: "completado"},
			2: {ID: 2, UsuarioID: 2, PaqueteGemasID: 1, Monto: 4.99, Estado: "pendiente"},
		},
	}
	srv := misiones.NuevoServicio(repo)
	r := chi.NewRouter()
	(&GraphQL{Servicio: srv}).Rutas(r, tokens)
	return r, tokens
}

func TestGraphQLSeguridadYReportes(t *testing.T) {
	h, tokens := enrutadorGraphQL()
	q := `{"query":"{ resumenPagos { totalPagos montoTotal porEstado { estado cantidad montoTotal } } }"}`

	// Sin token -> 401
	g := httptest.NewRecorder()
	h.ServeHTTP(g, httptest.NewRequest(http.MethodPost, "/graphql", strings.NewReader(q)))
	if g.Code != http.StatusUnauthorized {
		t.Fatalf("sin token: se esperaba 401 y llegó %d", g.Code)
	}

	// Jugador -> 403
	tkJug, _ := tokens.Emitir(sesion.Usuario{ID: 1, Nombre: "ana", Rol: sesion.RolJugador})
	pJug := httptest.NewRequest(http.MethodPost, "/graphql", strings.NewReader(q))
	pJug.Header.Set("Authorization", "Bearer "+tkJug)
	g = httptest.NewRecorder()
	h.ServeHTTP(g, pJug)
	if g.Code != http.StatusForbidden {
		t.Fatalf("jugador: se esperaba 403 y llegó %d", g.Code)
	}

	// Admin -> 200 con data
	tkAdmin, _ := tokens.Emitir(sesion.Usuario{ID: 2, Nombre: "luis", Rol: sesion.RolAdmin})
	pAdmin := httptest.NewRequest(http.MethodPost, "/graphql", strings.NewReader(q))
	pAdmin.Header.Set("Authorization", "Bearer "+tkAdmin)
	g = httptest.NewRecorder()
	h.ServeHTTP(g, pAdmin)
	if g.Code != http.StatusOK || !strings.Contains(g.Body.String(), `"resumenPagos"`) {
		t.Fatalf("admin: %d %s", g.Code, g.Body.String())
	}

	// Profundidad > 5 -> rechazada (400 con errors)
	qProf := `{"query":"{ a { b { c { d { e { f } } } } } }"}`
	pProf := httptest.NewRequest(http.MethodPost, "/graphql", strings.NewReader(qProf))
	pProf.Header.Set("Authorization", "Bearer "+tkAdmin)
	g = httptest.NewRecorder()
	h.ServeHTTP(g, pProf)
	if g.Code != http.StatusBadRequest || !strings.Contains(g.Body.String(), `"errors"`) {
		t.Fatalf("profundidad: %d %s", g.Code, g.Body.String())
	}
}
