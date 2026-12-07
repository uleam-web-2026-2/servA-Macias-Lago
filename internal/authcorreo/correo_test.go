package authcorreo

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func peticion(t *testing.T, fn func(w http.ResponseWriter, r *http.Request), cuerpo string) *httptest.ResponseRecorder {
	t.Helper()
	w := httptest.NewRecorder()
	fn(w, httptest.NewRequest("POST", "/", strings.NewReader(cuerpo)))
	return w
}

func TestVerificacionSoloUnaVez(t *testing.T) {
	m := NuevoManejador(nil, ConfigSMTP{}, 5*time.Second)
	var codigo string
	m.enviar = func(_, c string) error { codigo = c; return nil }
	if w := peticion(t, m.EnviarCodigo, `{"email":"persona@example.com"}`); w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	if len(codigo) != 6 {
		t.Fatal("el código debe tener seis dígitos")
	}
	if w := peticion(t, m.EnviarCodigo, `{"email":"persona@example.com"}`); w.Code != 429 {
		t.Fatal(w.Code, w.Body.String())
	}
	cuerpo := `{"email":"persona@example.com","code":"` + codigo + `"}`
	w := peticion(t, m.VerificarCodigo, cuerpo)
	if w.Code != 200 {
		t.Fatal(w.Code, w.Body.String())
	}
	var dato map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &dato); err != nil || len(dato["verification_token"]) != 64 {
		t.Fatal("prueba de verificación inválida")
	}
	if w := peticion(t, m.VerificarCodigo, cuerpo); w.Code != 422 {
		t.Fatal("el código no puede reutilizarse", w.Code)
	}
}

func TestCodigoVencidoYLimiteDeIntentos(t *testing.T) {
	m := NuevoManejador(nil, ConfigSMTP{}, 5*time.Second)
	m.pendientes["persona@example.com"] = verificacion{codigo: "123456", vence: time.Now().Add(time.Minute)}
	for i := 0; i < 5; i++ {
		if w := peticion(t, m.VerificarCodigo, `{"email":"persona@example.com","code":"000000"}`); w.Code != 422 {
			t.Fatal(w.Code)
		}
	}
	if w := peticion(t, m.VerificarCodigo, `{"email":"persona@example.com","code":"123456"}`); w.Code != 422 {
		t.Fatal("se aceptó después de cinco errores")
	}
	m.pendientes["persona@example.com"] = verificacion{codigo: "123456", vence: time.Now().Add(-time.Minute)}
	if w := peticion(t, m.VerificarCodigo, `{"email":"persona@example.com","code":"123456"}`); w.Code != 422 {
		t.Fatal("se aceptó código vencido")
	}
}

func TestRegistroSinVerificarYFalloSMTP(t *testing.T) {
	m := NuevoManejador(nil, ConfigSMTP{}, 5*time.Second)
	if w := peticion(t, m.Registrar, `{"email":"persona@example.com","password":"123456"}`); w.Code != 422 {
		t.Fatal(w.Code)
	}
	m.enviar = func(_, _ string) error { return errors.New("fallo simulado") }
	if w := peticion(t, m.EnviarCodigo, `{"email":"persona@example.com"}`); w.Code != 503 {
		t.Fatal(w.Code)
	}
	if len(m.pendientes) != 0 {
		t.Fatal("no debe conservar un código que no se pudo enviar")
	}
}
