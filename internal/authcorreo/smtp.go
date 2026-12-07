package authcorreo

import (
	"crypto/tls"
	"errors"
	"fmt"
	"net"
	"net/smtp"
	"time"
)

type ConfigSMTP struct{ Host, Port, User, Pass string }

// Compatible con SMTP autenticado con STARTTLS (587) o TLS implícito (465).
// Nunca transmite credenciales por una conexión sin cifrar.
func (c ConfigSMTP) enviar(destino, codigo string, espera time.Duration) error {
	remitente, ok := normalizarCorreo(c.User)
	if !ok || c.Pass == "" || c.Host == "" || (c.Port != "587" && c.Port != "465") {
		return errors.New("configuración SMTP incompleta o puerto inválido")
	}
	direccion := net.JoinHostPort(c.Host, c.Port)
	inicio := time.Now()
	conn, err := net.DialTimeout("tcp", direccion, espera)
	if err != nil {
		return errors.New("conexión SMTP fallida")
	}
	defer conn.Close()
	if err = conn.SetDeadline(inicio.Add(espera)); err != nil {
		return errors.New("no se pudo limitar el tiempo SMTP")
	}
	tlsCfg := &tls.Config{ServerName: c.Host, MinVersion: tls.VersionTLS12}
	if c.Port == "465" {
		segura := tls.Client(conn, tlsCfg)
		if err := segura.Handshake(); err != nil {
			return errors.New("negociación TLS fallida")
		}
		conn = segura
	}
	cliente, err := smtp.NewClient(conn, c.Host)
	if err != nil {
		return errors.New("saludo SMTP fallido")
	}
	defer cliente.Close()
	if c.Port == "587" {
		if ok, _ := cliente.Extension("STARTTLS"); !ok {
			return errors.New("el servidor SMTP no ofrece STARTTLS")
		}
		if err := cliente.StartTLS(tlsCfg); err != nil {
			return errors.New("negociación STARTTLS fallida")
		}
	}
	if err := cliente.Auth(smtp.PlainAuth("", c.User, c.Pass, c.Host)); err != nil {
		return errors.New("autenticación SMTP rechazada")
	}
	if err := cliente.Mail(remitente); err != nil {
		return errors.New("remitente SMTP rechazado")
	}
	if err := cliente.Rcpt(destino); err != nil {
		return errors.New("destinatario SMTP rechazado")
	}
	data, err := cliente.Data()
	if err != nil {
		return errors.New("servidor SMTP no aceptó DATA")
	}
	mensaje := fmt.Sprintf("From: %s\r\nTo: %s\r\nSubject: DoubleLevel - Codigo de verificacion\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\nTu codigo de DoubleLevel es: %s\r\nVence en 10 minutos. No lo compartas.\r\n", remitente, destino, codigo)
	if _, err := data.Write([]byte(mensaje)); err != nil {
		return errors.New("envío SMTP fallido")
	}
	if err := data.Close(); err != nil {
		return errors.New("servidor SMTP no confirmó el mensaje")
	}
	// DATA aceptado: un fallo de QUIT no implica que el mensaje no se haya enviado.
	_ = cliente.Quit()
	return nil
}
