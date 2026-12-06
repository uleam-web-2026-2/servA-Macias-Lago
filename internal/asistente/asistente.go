package asistente

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
)

type Modelo interface {
	Completar(ctx context.Context, instrucciones, texto string) (string, error)
}

var (
	ErrNoEntendio    = errors.New("no se entendió la frase")
	ErrNoDisponible  = errors.New("el asistente no está disponible")
	ErrFraseInvalida = errors.New("la frase está vacía o es muy larga")
)

type Sugerencia struct {
	PaqueteGemasID uint    `json:"paquete_gemas_id"`
	Monto          float64 `json:"monto"`
}

type Asistente struct {
	modelo   Modelo
	paquetes func() ([]misiones.PaqueteGemas, error)
	espera   time.Duration
}

func Nuevo(m Modelo, paquetes func() ([]misiones.PaqueteGemas, error), espera time.Duration) *Asistente {
	return &Asistente{modelo: m, paquetes: paquetes, espera: espera}
}

func (a *Asistente) Interpretar(ctx context.Context, frase string) (Sugerencia, error) {
	frase = strings.TrimSpace(frase)
	if frase == "" || len([]rune(frase)) > 300 {
		return Sugerencia{}, ErrFraseInvalida
	}
	paquetes, err := a.paquetes()
	if err != nil {
		return Sugerencia{}, err
	}
	ctx, cancelar := context.WithTimeout(ctx, a.espera)
	defer cancelar()

	texto, err := a.modelo.Completar(ctx, instrucciones(paquetes), frase)
	if err != nil {
		return Sugerencia{}, fmt.Errorf("%w: %v", ErrNoDisponible, err)
	}
	return leer(texto, paquetes)
}

func instrucciones(paquetes []misiones.PaqueteGemas) string {
	var b strings.Builder
	b.WriteString("Eres el asistente de compras de DoubleLevel (tienda de paquetes de gemas). ")
	b.WriteString("Convierte la frase del jugador en una sugerencia de paquete de gemas.\nPaquetes disponibles:\n")
	for _, p := range paquetes {
		fmt.Fprintf(&b, "- %d: %s (%d gemas, $%.2f)\n", p.ID, p.Nombre, p.CantidadGemas, p.Precio)
	}
	b.WriteString(`Responde solo un objeto JSON con estas claves:
"entendido": true si la frase pide un paquete de gemas, false si no;
"paquete_gemas_id": el número del paquete de la lista;
"monto": el precio decimal exacto del paquete elegido.`)
	return b.String()
}

func leer(texto string, paquetes []misiones.PaqueteGemas) (Sugerencia, error) {
	if i, j := strings.Index(texto, "{"), strings.LastIndex(texto, "}"); i >= 0 && j > i {
		texto = texto[i : j+1]
	}
	var r struct {
		Entendido      bool    `json:"entendido"`
		PaqueteGemasID uint    `json:"paquete_gemas_id"`
		Monto          float64 `json:"monto"`
	}
	if err := json.Unmarshal([]byte(texto), &r); err != nil || !r.Entendido {
		return Sugerencia{}, ErrNoEntendio
	}
	for _, p := range paquetes {
		if p.ID == r.PaqueteGemasID {
			return Sugerencia{PaqueteGemasID: p.ID, Monto: p.Precio}, nil
		}
	}
	return Sugerencia{}, ErrNoEntendio
}
