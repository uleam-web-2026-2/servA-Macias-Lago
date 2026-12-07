package config

import (
	"fmt"
	"os"
	"strconv"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	DatabaseURL  string
	Puerto       string
	TiempoEspera time.Duration
	ClaveFirma   string
	TiempoIA     time.Duration
	LimiteIA     int
	SMTPHost     string
	SMTPPort     string
	SMTPUser     string
	SMTPPass     string
}

func Cargar() (Config, error) {
	_ = godotenv.Load()
	var c Config

	c.DatabaseURL = os.Getenv("DATABASE_URL")
	if c.DatabaseURL == "" {
		return c, fmt.Errorf("falta DATABASE_URL (copie .env.example a .env y complete la contraseña)")
	}

	c.ClaveFirma = os.Getenv("CLAVE_FIRMA")
	if c.ClaveFirma == "" {
		return c, fmt.Errorf("falta CLAVE_FIRMA (copie .env.example a .env)")
	}

	c.Puerto = os.Getenv("PUERTO")
	if c.Puerto == "" {
		c.Puerto = "8080"
	}

	segundos := os.Getenv("TIEMPO_ESPERA_SEGUNDOS")
	if segundos == "" {
		segundos = "5"
	}

	n, err := strconv.Atoi(segundos)
	if err != nil || n <= 0 {
		return c, fmt.Errorf("TIEMPO_ESPERA_SEGUNDOS debe ser un entero mayor que cero, llegó %q", segundos)
	}
	c.TiempoEspera = time.Duration(n) * time.Second
	c.TiempoIA = c.TiempoEspera - time.Second
	if c.TiempoIA < time.Second {
		c.TiempoIA = time.Second
	}
	c.LimiteIA = 10
	if v := os.Getenv("LIMITE_IA_POR_HORA"); v != "" {
		if c.LimiteIA, err = strconv.Atoi(v); err != nil || c.LimiteIA < 1 || c.LimiteIA > 20 {
			return c, fmt.Errorf("LIMITE_IA_POR_HORA debe ser un entero de 1 a 20, llegó %q", v)
		}
	}
	c.SMTPHost = os.Getenv("SMTP_HOST")
	if c.SMTPHost == "" {
		c.SMTPHost = "smtp.gmail.com"
	}
	c.SMTPPort = os.Getenv("SMTP_PORT")
	if c.SMTPPort == "" {
		c.SMTPPort = "587"
	}
	c.SMTPUser = os.Getenv("SMTP_USER")
	c.SMTPPass = os.Getenv("SMTP_PASS")
	return c, nil
}
