package authcorreo

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math/big"
	"net/http"
	"net/mail"
	"strings"
	"sync"
	"time"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

const duracionCodigo = 10 * time.Minute
const duracionVerificacion = 15 * time.Minute
const pausaEnvio = time.Minute
const maxIntentos = 5

type verificacion struct {
	codigo   string
	prueba   string
	vence    time.Time
	enviado  time.Time
	intentos int
}

type Manejador struct {
	db         *gorm.DB
	enviar     func(string, string) error
	mu         sync.Mutex
	pendientes map[string]verificacion
}

func NuevoManejador(db *gorm.DB, smtp ConfigSMTP, espera time.Duration) *Manejador {
	limite := espera - time.Second
	if limite <= 0 {
		limite = time.Second
	}
	return &Manejador{db: db, pendientes: make(map[string]verificacion), enviar: func(correo, codigo string) error { return smtp.enviar(correo, codigo, limite) }}
}

func normalizarCorreo(s string) (string, bool) {
	s = strings.ToLower(strings.TrimSpace(s))
	a, err := mail.ParseAddress(s)
	_, dominio, tieneArroba := strings.Cut(s, "@")
	return s, err == nil && a.Address == s && tieneArroba && len(s) <= 254 && strings.Contains(dominio, ".")
}

func leer(w http.ResponseWriter, r *http.Request, destino any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 4096)
	if err := json.NewDecoder(r.Body).Decode(destino); err != nil {
		fallo(w, 400, "La solicitud no es válida.")
		return false
	}
	return true
}

func jsonRespuesta(w http.ResponseWriter, estado int, datos any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(estado)
	_ = json.NewEncoder(w).Encode(datos)
}
func fallo(w http.ResponseWriter, estado int, texto string) {
	jsonRespuesta(w, estado, map[string]string{"error": texto})
}

func (m *Manejador) EnviarCodigo(w http.ResponseWriter, r *http.Request) {
	var p struct {
		Email string `json:"email"`
	}
	if !leer(w, r, &p) {
		return
	}
	correo, ok := normalizarCorreo(p.Email)
	if !ok {
		fallo(w, 422, "Escribe un correo electrónico válido.")
		return
	}
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		fallo(w, 500, "No se pudo generar el código.")
		return
	}
	codigo := fmt.Sprintf("%06d", n.Int64())
	ahora := time.Now()
	m.mu.Lock()
	for k, v := range m.pendientes {
		if !ahora.Before(v.vence) {
			delete(m.pendientes, k)
		}
	}
	if v, existe := m.pendientes[correo]; existe && ahora.Sub(v.enviado) < pausaEnvio {
		m.mu.Unlock()
		fallo(w, 429, "Espera un minuto antes de solicitar otro código.")
		return
	}
	if len(m.pendientes) >= 10000 {
		m.mu.Unlock()
		fallo(w, 503, "El servicio de verificación está ocupado.")
		return
	}
	m.pendientes[correo] = verificacion{codigo: codigo, vence: ahora.Add(duracionCodigo), enviado: ahora}
	m.mu.Unlock()
	if err := m.enviar(correo, codigo); err != nil {
		m.mu.Lock()
		if v := m.pendientes[correo]; v.enviado.Equal(ahora) {
			delete(m.pendientes, correo)
		}
		m.mu.Unlock()
		// No imprimir contraseña SMTP, código ni dirección del destinatario.
		slog.Error("smtp: no se pudo enviar el código", "etapa", err.Error())
		fallo(w, 503, "No se pudo enviar el código. Inténtalo de nuevo más tarde.")
		return
	}
	jsonRespuesta(w, 200, map[string]string{"message": "Código enviado."})
}

func (m *Manejador) VerificarCodigo(w http.ResponseWriter, r *http.Request) {
	var p struct {
		Email  string `json:"email"`
		Codigo string `json:"code"`
	}
	if !leer(w, r, &p) {
		return
	}
	correo, ok := normalizarCorreo(p.Email)
	if !ok {
		fallo(w, 422, "Correo no válido.")
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	v, existe := m.pendientes[correo]
	if !existe || v.codigo == "" || !time.Now().Before(v.vence) || v.intentos >= maxIntentos {
		fallo(w, 422, "El código no es válido o ha vencido. Solicita uno nuevo.")
		return
	}
	v.intentos++
	if subtle.ConstantTimeCompare([]byte(v.codigo), []byte(strings.TrimSpace(p.Codigo))) != 1 {
		m.pendientes[correo] = v
		fallo(w, 422, "El código no coincide o ha vencido.")
		return
	}
	var b [32]byte
	if _, err := rand.Read(b[:]); err != nil {
		fallo(w, 500, "No se pudo completar la verificación.")
		return
	}
	v.codigo = ""
	v.prueba = hex.EncodeToString(b[:])
	v.vence = time.Now().Add(duracionVerificacion)
	m.pendientes[correo] = v
	jsonRespuesta(w, 200, map[string]string{"message": "Correo verificado.", "verification_token": v.prueba})
}

func (m *Manejador) Registrar(w http.ResponseWriter, r *http.Request) {
	var p struct {
		Email          string `json:"email"`
		Password       string `json:"password"`
		Prueba         string `json:"verification_token"`
		Origen         string `json:"origen"`
		AceptaContacto bool   `json:"acepta_contacto"`
	}
	if !leer(w, r, &p) {
		return
	}
	correo, ok := normalizarCorreo(p.Email)
	origen := strings.TrimSpace(p.Origen)
	if !ok || len(p.Password) < 6 || len(p.Password) > 72 || len(origen) > 100 {
		fallo(w, 422, "Revisa el correo, la contraseña y el origen del registro.")
		return
	}
	m.mu.Lock()
	v, existe := m.pendientes[correo]
	if !existe || v.prueba == "" || !time.Now().Before(v.vence) || subtle.ConstantTimeCompare([]byte(v.prueba), []byte(p.Prueba)) != 1 {
		m.mu.Unlock()
		fallo(w, 422, "Verifica nuevamente tu correo antes de registrarte.")
		return
	}
	// Reserva la prueba para una sola solicitud, incluso si llegan dos peticiones simultáneas.
	delete(m.pendientes, correo)
	m.mu.Unlock()
	resumen, err := bcrypt.GenerateFromPassword([]byte(p.Password), bcrypt.DefaultCost)
	if err != nil {
		fallo(w, 500, "No se pudo proteger la contraseña.")
		return
	}
	if m.db == nil {
		fallo(w, 503, "La base de datos no está disponible.")
		return
	}
	err = m.db.WithContext(r.Context()).Transaction(func(tx *gorm.DB) error {
		var existente sesion.Usuario
		err := tx.Where("nombre = ?", correo).First(&existente).Error
		if err == nil {
			return errCuentaExiste
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		perfil := misiones.Usuario{Nombre: correo, Correo: correo, Rol: sesion.RolJugador, Clase: "Aprendiz", Nivel: 1}
		if err := tx.Create(&perfil).Error; err != nil {
			return err
		}
		cuenta := sesion.Usuario{Nombre: correo, Rol: sesion.RolJugador, ClaveHash: string(resumen), PerfilID: &perfil.ID, Origen: origen, AceptaContacto: p.AceptaContacto}
		return tx.Create(&cuenta).Error
	})
	if err != nil {
		if errors.Is(err, errCuentaExiste) {
			fallo(w, 409, "El correo ya tiene una cuenta. Inicia sesión.")
			return
		}
		slog.Error("registro: no se pudo crear la cuenta", "tipo", fmt.Sprintf("%T", err))
		fallo(w, 500, "No se pudo registrar la cuenta. Solicita un código nuevo.")
		return
	}
	jsonRespuesta(w, 201, map[string]string{"message": "Cuenta registrada."})
}

var errCuentaExiste = errors.New("cuenta existente")

// Las cuentas de demostración siguen funcionando con los mismos usuarios y roles.
// La cuenta ana se vincula al perfil semilla Gia que ya utilizaba el pago de ejemplo.
func VincularSemillas(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		for _, nombre := range []string{"ana", "eva", "luis"} {
			var cuenta sesion.Usuario
			if err := tx.Where("nombre = ?", nombre).First(&cuenta).Error; err != nil {
				return err
			}
			if cuenta.PerfilID != nil {
				continue
			}
			correo := nombre + "@doublelevel.ec"
			var perfil misiones.Usuario
			if nombre == "ana" {
				err := tx.Where("correo = ?", "gia@doublelevel.ec").First(&perfil).Error
				if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
					return err
				}
			}
			if perfil.ID == 0 {
				err := tx.Where("correo = ?", correo).First(&perfil).Error
				if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
					return err
				}
			}
			if perfil.ID == 0 {
				perfil = misiones.Usuario{Nombre: nombre, Correo: correo, Rol: cuenta.Rol, Clase: "Aprendiz", Nivel: 1}
				if err := tx.Create(&perfil).Error; err != nil {
					return err
				}
			}
			if err := tx.Model(&cuenta).Update("perfil_id", perfil.ID).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
