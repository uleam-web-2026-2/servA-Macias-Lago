package authcorreo

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"log/slog"
	"math/big"
	"net/http"
	"net/smtp"
	"strings"
	"sync"
	"time"
)

type ConfigSMTP struct {
	Host string
	Port string
	User string
	Pass string
}

type entradaCodigo struct {
	codigo string
	expira time.Time
}

type Manejador struct {
	mu      sync.Mutex
	codigos map[string]entradaCodigo
	smtp    ConfigSMTP
}

func NuevoManejador(smtpCfg ConfigSMTP) *Manejador {
	host := strings.TrimSpace(smtpCfg.Host)
	if host == "" {
		host = "smtp.gmail.com"
	}
	port := strings.TrimSpace(smtpCfg.Port)
	if port == "" {
		port = "587"
	}
	return &Manejador{
		codigos: make(map[string]entradaCodigo),
		smtp: ConfigSMTP{
			Host: host,
			Port: port,
			User: strings.TrimSpace(smtpCfg.User),
			Pass: strings.TrimSpace(smtpCfg.Pass),
		},
	}
}

func generarCodigo6Digitos() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(900000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()+100000), nil
}

func escribirJSON(w http.ResponseWriter, estado int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(estado)
	_ = json.NewEncoder(w).Encode(payload)
}

func (m *Manejador) enviarCorreoSMTP(destino, codigo string) error {
	addr := fmt.Sprintf("%s:%s", m.smtp.Host, m.smtp.Port)
	auth := smtp.PlainAuth("", m.smtp.User, m.smtp.Pass, m.smtp.Host)
	asunto := "Codigo de verificacion - DOUBLELEVEL"
	cuerpo := fmt.Sprintf(
		"From: %s\r\nTo: %s\r\nSubject: %s\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=\"utf-8\"\r\n\r\nTu codigo de verificacion de 6 digitos es: %s\r\nEste codigo vence en 10 minutos.\r\n",
		m.smtp.User,
		destino,
		asunto,
		codigo,
	)
	return smtp.SendMail(addr, auth, m.smtp.User, []string{destino}, []byte(cuerpo))
}

func (m *Manejador) EnviarCodigo(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		escribirJSON(w, http.StatusBadRequest, map[string]string{"message": "Solicitud inválida."})
		return
	}

	correo := strings.TrimSpace(strings.ToLower(req.Email))
	if correo == "" || !strings.Contains(correo, "@") {
		escribirJSON(w, http.StatusBadRequest, map[string]string{"message": "Correo electrónico inválido."})
		return
	}

	codigo, err := generarCodigo6Digitos()
	if err != nil {
		escribirJSON(w, http.StatusInternalServerError, map[string]string{"message": "No se pudo generar el código."})
		return
	}

	if m.smtp.User != "" && m.smtp.Pass != "" {
		if err := m.enviarCorreoSMTP(correo, codigo); err != nil {
			slog.Error("error enviando correo de verificacion", "email", correo, "error", err)
			escribirJSON(w, http.StatusInternalServerError, map[string]string{"message": "No se pudo enviar el código de verificación al correo."})
			return
		}
	} else {
		slog.Info("codigo de verificacion generado (sin SMTP)", "email", correo, "codigo", codigo)
	}

	m.mu.Lock()
	m.codigos[correo] = entradaCodigo{
		codigo: codigo,
		expira: time.Now().Add(10 * time.Minute),
	}
	m.mu.Unlock()

	escribirJSON(w, http.StatusOK, map[string]string{"message": "Código enviado."})
}

func (m *Manejador) VerificarCodigo(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email string `json:"email"`
		Code  string `json:"code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		escribirJSON(w, http.StatusBadRequest, map[string]string{"message": "Solicitud inválida."})
		return
	}

	correo := strings.TrimSpace(strings.ToLower(req.Email))
	codigoIngresado := strings.TrimSpace(req.Code)

	m.mu.Lock()
	entrada, existe := m.codigos[correo]
	if existe && time.Now().After(entrada.expira) {
		delete(m.codigos, correo)
		existe = false
	}
	if existe && entrada.codigo == codigoIngresado {
		delete(m.codigos, correo)
		m.mu.Unlock()
		escribirJSON(w, http.StatusOK, map[string]string{"message": "Correo verificado."})
		return
	}
	m.mu.Unlock()

	escribirJSON(w, http.StatusBadRequest, map[string]string{"message": "El código no coincide o ha expirado."})
}