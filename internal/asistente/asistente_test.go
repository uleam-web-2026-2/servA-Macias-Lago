package asistente

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
)

type modeloFalso struct {
	respuesta string
	tarda     time.Duration
	err       error
	recibido  string
}

func (m *modeloFalso) Completar(ctx context.Context, instrucciones, texto string) (string, error) {
	m.recibido = instrucciones + "\n" + texto
	select {
	case <-time.After(m.tarda):
	case <-ctx.Done():
		return "", ctx.Err()
	}
	return m.respuesta, m.err
}

func paquetesEjemplo() ([]misiones.PaqueteGemas, error) {
	return []misiones.PaqueteGemas{
		{ID: 1, Nombre: "Cofre de 500 Gemas", Precio: 4.99, CantidadGemas: 500},
		{ID: 2, Nombre: "Cofre Real de 1200 Gemas", Precio: 9.99, CantidadGemas: 1200},
	}, nil
}

func TestInterpretarUnaFraseBuena(t *testing.T) {
	m := &modeloFalso{respuesta: `{"entendido": true, "paquete_gemas_id": 2, "monto": 9.99}`}
	s, err := Nuevo(m, paquetesEjemplo, time.Second).Interpretar(context.Background(), "quiero el cofre real de 1200 gemas")
	if err != nil {
		t.Fatal(err)
	}
	if s.PaqueteGemasID != 2 || s.Monto != 9.99 {
		t.Fatalf("sugerencia inesperada: %+v", s)
	}
}

func TestLoQueInventaElModeloNoPasa(t *testing.T) {
	casos := map[string]string{
		"no es JSON":       "Claro, aquí tiene su paquete",
		"no entendió":      `{"entendido": false}`,
		"paquete ficticio": `{"entendido": true, "paquete_gemas_id": 99, "monto": 1.00}`,
	}
	for nombre, resp := range casos {
		t.Run(nombre, func(t *testing.T) {
			_, err := Nuevo(&modeloFalso{respuesta: resp}, paquetesEjemplo, time.Second).Interpretar(context.Background(), "algo")
			if !errors.Is(err, ErrNoEntendio) {
				t.Fatalf("se esperaba ErrNoEntendio y llegó %v", err)
			}
		})
	}
}

func TestSiElModeloTardaSeCortaATiempo(t *testing.T) {
	m := &modeloFalso{tarda: 30 * time.Second}
	inicio := time.Now()
	_, err := Nuevo(m, paquetesEjemplo, 200*time.Millisecond).Interpretar(context.Background(), "cofre de 500")
	if !errors.Is(err, ErrNoDisponible) {
		t.Fatalf("se esperaba ErrNoDisponible y llegó %v", err)
	}
	if time.Since(inicio) > time.Second {
		t.Fatalf("tardó %v: el tiempo límite no cortó", time.Since(inicio))
	}
}

func TestAlModeloVanLosPaquetes(t *testing.T) {
	m := &modeloFalso{respuesta: `{"entendido": false}`}
	_, _ = Nuevo(m, paquetesEjemplo, time.Second).Interpretar(context.Background(), "cofre real")
	for _, debe := range []string{"Cofre Real de 1200 Gemas", "cofre real"} {
		if !strings.Contains(m.recibido, debe) {
			t.Errorf("al modelo no le llegó %q", debe)
		}
	}
}
