package herramientas

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

type PagoMCP struct {
	ID             uint      `json:"id"`
	UsuarioID      uint      `json:"usuario_id"`
	PaqueteGemasID uint      `json:"paquete_gemas_id"`
	Monto          float64   `json:"monto"`
	Estado         string    `json:"estado"`
	FechaCreacion  time.Time `json:"fecha_creacion"`
}

func dePago(p misiones.Pago) PagoMCP {
	return PagoMCP{
		ID:             p.ID,
		UsuarioID:      p.UsuarioID,
		PaqueteGemasID: p.PaqueteGemasID,
		Monto:          p.Monto,
		Estado:         p.Estado,
		FechaCreacion:  p.FechaCreacion,
	}
}

type (
	FiltroPagos struct {
		Estado string `json:"estado,omitempty" jsonschema:"opcional: pendiente, pago_por_verificar, completado o rechazado"`
	}
	ConID struct {
		ID uint `json:"id" jsonschema:"el número del pago"`
	}
	NuevoPago struct {
		PaqueteGemasID uint    `json:"paquete_gemas_id" jsonschema:"1: Cofre de 500 Gemas ($4.99), 2: Cofre Real de 1200 Gemas ($9.99)"`
		Monto          float64 `json:"monto" jsonschema:"monto decimal del paquete, por ejemplo 4.99"`
	}
	CambioDeEstado struct {
		ID     uint   `json:"id" jsonschema:"el número del pago"`
		Estado string `json:"estado" jsonschema:"el estado nuevo: pago_por_verificar o rechazado"`
	}
	ListaDePagos struct {
		Pagos []PagoMCP `json:"pagos"`
	}
)

func Nuevo(s *misiones.Servicio) *mcp.Server {
	srv := mcp.NewServer(&mcp.Implementation{Name: "doublelevel", Version: "1.0.0"}, nil)

	mcp.AddTool(srv, &mcp.Tool{
		Name:        "mis_pagos",
		Description: "Lista los pagos que la persona puede ver: los suyos, o todos si administra DoubleLevel.",
	}, func(ctx context.Context, req *mcp.CallToolRequest, in FiltroPagos) (*mcp.CallToolResult, ListaDePagos, error) {
		q := quien(req)
		lista, err := s.ListarPagosPara(q, in.Estado)
		salida := ListaDePagos{Pagos: []PagoMCP{}}
		for _, p := range lista {
			salida.Pagos = append(salida.Pagos, dePago(p))
		}
		return nil, salida, registrar("mis_pagos", q, err)
	})

	mcp.AddTool(srv, &mcp.Tool{
		Name:        "ver_pago",
		Description: "Muestra un pago por su número, si la persona lo puede ver.",
	}, func(ctx context.Context, req *mcp.CallToolRequest, in ConID) (*mcp.CallToolResult, PagoMCP, error) {
		q := quien(req)
		p, err := s.VerPagoPara(q, in.ID)
		return nil, dePago(p), registrar("ver_pago", q, err)
	})

	mcp.AddTool(srv, &mcp.Tool{
		Name:        "crear_pago",
		Description: "Registra un nuevo pago de paquete de gemas a nombre del usuario autenticado.",
	}, func(ctx context.Context, req *mcp.CallToolRequest, in NuevoPago) (*mcp.CallToolResult, PagoMCP, error) {
		q := quien(req)
		p, err := s.CrearPagoPor(q, misiones.PagoPeticion{PaqueteGemasID: in.PaqueteGemasID, Monto: in.Monto})
		return nil, dePago(p), registrar("crear_pago", q, err)
	})

	mcp.AddTool(srv, &mcp.Tool{
		Name:        "cambiar_estado_pago",
		Description: "Cambia el estado de un pago (por ejemplo a pago_por_verificar o rechazado). Solo quien administra.",
	}, func(ctx context.Context, req *mcp.CallToolRequest, in CambioDeEstado) (*mcp.CallToolResult, PagoMCP, error) {
		q := quien(req)
		p, err := s.CambiarEstadoPagoPor(q, in.ID, in.Estado)
		return nil, dePago(p), registrar("cambiar_estado_pago", q, err)
	})

	return srv
}

func quien(req *mcp.CallToolRequest) misiones.Quien {
	s, _ := req.Extra.TokenInfo.Extra["sesion"].(sesion.Sesion)
	return misiones.Quien{UsuarioID: s.UsuarioID, Nombre: s.Nombre, Administra: s.Administra()}
}

func registrar(herramienta string, q misiones.Quien, err error) error {
	resultado := "ok"
	if err != nil {
		resultado = err.Error()
	}
	slog.Info("mcp", "herramienta", herramienta, "usuario", q.Nombre, "resultado", resultado)
	switch {
	case err == nil:
		return nil
	case errors.Is(err, misiones.ErrSinPermiso), errors.Is(err, misiones.ErrNoEsSuya):
		return errors.New("403: " + err.Error())
	case errors.Is(err, misiones.ErrNoExiste):
		return errors.New("404: " + err.Error())
	case errors.Is(err, misiones.ErrEstadoInvalido), errors.Is(err, misiones.ErrTransicion):
		return errors.New("422: " + err.Error())
	default:
		return errors.New("500: no se pudo completar la operación")
	}
}
