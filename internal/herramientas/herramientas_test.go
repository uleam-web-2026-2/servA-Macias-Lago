package herramientas

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

type repoEnMemoria struct {
	misiones.Repositorio
	todos []misiones.Pago
}

func (r *repoEnMemoria) ListarPagos(estado string) ([]misiones.Pago, error) { return r.todos, nil }
func (r *repoEnMemoria) BuscarPago(id uint) (misiones.Pago, error) {
	for _, p := range r.todos {
		if p.ID == id {
			return p, nil
		}
	}
	return misiones.Pago{}, misiones.ErrNoExiste
}
func (r *repoEnMemoria) GuardarPago(p *misiones.Pago) error {
	for i := range r.todos {
		if r.todos[i].ID == p.ID {
			r.todos[i] = *p
			return nil
		}
	}
	return misiones.ErrNoExiste
}

var tokensDePrueba = sesion.NuevosTokens("secreto-de-las-pruebas-mcp")

func servidorMCP(t *testing.T) (string, *repoEnMemoria) {
	t.Helper()
	repo := &repoEnMemoria{todos: []misiones.Pago{
		{ID: 1, UsuarioID: 1, PaqueteGemasID: 1, Monto: 4.99, Estado: "pendiente"},
		{ID: 2, UsuarioID: 2, PaqueteGemasID: 2, Monto: 9.99, Estado: "pendiente"},
	}}
	srv := httptest.NewServer(Manejador(Nuevo(misiones.NuevoServicio(repo)), tokensDePrueba))
	t.Cleanup(srv.Close)
	return srv.URL + "/mcp", repo
}

func token(t *testing.T, id uint, nombre, rol string) string {
	tk, err := tokensDePrueba.Emitir(sesion.Usuario{ID: id, Nombre: nombre, Rol: rol})
	if err != nil {
		t.Fatal(err)
	}
	return tk
}

type conBearer struct{ token string }

func (c conBearer) RoundTrip(r *http.Request) (*http.Response, error) {
	r = r.Clone(r.Context())
	r.Header.Set("Authorization", "Bearer "+c.token)
	return http.DefaultTransport.RoundTrip(r)
}

func conectar(t *testing.T, url, tk string, bearer bool) (*mcp.ClientSession, error) {
	t.Helper()
	transporte := &mcp.StreamableClientTransport{Endpoint: url, MaxRetries: -1}
	if bearer {
		transporte.HTTPClient = &http.Client{Transport: conBearer{tk}}
	} else if tk != "" {
		transporte.Endpoint += "?token=" + tk
	}
	cliente := mcp.NewClient(&mcp.Implementation{Name: "prueba", Version: "1"}, nil)
	ses, err := cliente.Connect(context.Background(), transporte, nil)
	if err == nil {
		t.Cleanup(func() { ses.Close() })
	}
	return ses, err
}

func llamar(t *testing.T, s *mcp.ClientSession, nombre string, args map[string]any) *mcp.CallToolResult {
	t.Helper()
	res, err := s.CallTool(context.Background(), &mcp.CallToolParams{Name: nombre, Arguments: args})
	if err != nil {
		t.Fatal(err)
	}
	return res
}

func texto(r *mcp.CallToolResult) string {
	var b strings.Builder
	for _, c := range r.Content {
		if tc, ok := c.(*mcp.TextContent); ok {
			b.WriteString(tc.Text)
		}
	}
	return b.String()
}

func TestListaLasHerramientasConDescripcionYParametros(t *testing.T) {
	url, _ := servidorMCP(t)
	s, err := conectar(t, url, token(t, 1, "ana", sesion.RolJugador), true)
	if err != nil {
		t.Fatal(err)
	}
	lista, err := s.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(lista.Tools) < 3 {
		t.Fatalf("hay %d herramientas", len(lista.Tools))
	}
	for _, h := range lista.Tools {
		esquema, _ := json.Marshal(h.InputSchema)
		if h.Description == "" || !strings.Contains(string(esquema), `"properties"`) {
			t.Errorf("%s: sin descripción o sin parámetros: %s", h.Name, esquema)
		}
	}
}

func TestCadaQuienVeSoloLoSuyo(t *testing.T) {
	url, _ := servidorMCP(t)
	for _, bearer := range []bool{true, false} {
		s, err := conectar(t, url, token(t, 2, "eva", sesion.RolJugador), bearer)
		if err != nil {
			t.Fatalf("bearer=%v: %v", bearer, err)
		}
		res := llamar(t, s, "mis_pagos", map[string]any{})
		if res.IsError || !strings.Contains(texto(res), `"usuario_id":2`) || strings.Contains(texto(res), `"usuario_id":1`) {
			t.Fatalf("bearer=%v, eva ve: %s", bearer, texto(res))
		}
		if res := llamar(t, s, "ver_pago", map[string]any{"id": 1}); !res.IsError || !strings.HasPrefix(texto(res), "403") {
			t.Fatalf("bearer=%v, eva abrió el pago de ana: %s", bearer, texto(res))
		}
	}
}

func TestSinTokenSeRechaza(t *testing.T) {
	url, _ := servidorMCP(t)
	if _, err := conectar(t, url, "", false); err == nil {
		t.Fatal("sin token se conectó")
	}
	if _, err := conectar(t, url, "token-inventado", true); err == nil {
		t.Fatal("con un token inventado se conectó")
	}
}

func TestLaIANoPuedeMasQueLaPersona(t *testing.T) {
	url, repo := servidorMCP(t)
	ana, _ := conectar(t, url, token(t, 1, "ana", sesion.RolJugador), true)
	res := llamar(t, ana, "cambiar_estado_pago", map[string]any{"id": 1, "estado": "pago_por_verificar"})
	if !res.IsError || !strings.HasPrefix(texto(res), "403") || repo.todos[0].Estado != "pendiente" {
		t.Fatalf("ana: %s · el pago quedó %s", texto(res), repo.todos[0].Estado)
	}
	luis, _ := conectar(t, url, token(t, 3, "luis", sesion.RolAdmin), false)
	if res := llamar(t, luis, "cambiar_estado_pago", map[string]any{"id": 1, "estado": "pago_por_verificar"}); res.IsError {
		t.Fatalf("luis: %s", texto(res))
	}
	if res := llamar(t, luis, "cambiar_estado_pago", map[string]any{"id": 1, "estado": "pendiente"}); !res.IsError || !strings.HasPrefix(texto(res), "422") {
		t.Fatalf("luis, transición prohibida: %s", texto(res))
	}
}
