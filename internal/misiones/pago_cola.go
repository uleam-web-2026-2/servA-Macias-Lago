package misiones

import (
	"context"
	"errors"
	"time"
)

const (
	PagoColaPendiente = "pendiente"
	PagoColaAprobado  = "aprobado"
	PagoColaRechazado = "rechazado"

	TemaCobroPedido   = "cobro_pedido"
	TemaCobroResuelto = "cobro_resuelto"
)

var (
	ErrPagoEnCurso = errors.New("este pago ya tiene un cobro pendiente o aprobado")
	ErrNoEsSuya    = errors.New("este pago no pertenece al usuario")
)

type SolicitudPago struct {
	ID           uint      `gorm:"primaryKey" json:"-"`
	PagoID       uint      `gorm:"not null;index" json:"pago_id"`
	Clave        string    `gorm:"size:64;uniqueIndex;not null" json:"-"`
	Monto        int       `gorm:"not null" json:"monto"` // en centavos
	Cupon        string    `gorm:"size:32" json:"cupon"`
	Estado       string    `gorm:"size:20;not null" json:"estado"`
	MontoCobrado int       `gorm:"not null" json:"monto_cobrado"`
	Motivo       string    `gorm:"size:200" json:"motivo"`
	CreatedAt    time.Time `json:"-"`
	UpdatedAt    time.Time `json:"-"`
}

func (SolicitudPago) TableName() string {
	return "solicitudes_pago"
}

type PedidoCobro struct {
	Clave   string `json:"clave"`
	PagoID  uint   `json:"pago_id"`
	Monto   int    `json:"monto"` // centavos
	Cupon   string `json:"cupon"`
	Tarjeta string `json:"tarjeta"`
}

type CobroResuelto struct {
	Clave        string `json:"clave"`
	PagoID       uint   `json:"pago_id"`
	Estado       string `json:"estado"`
	MontoCobrado int    `json:"monto_cobrado"`
	Motivo       string `json:"motivo"`
}

type RepositorioPagosCola interface {
	PedirCobro(ctx context.Context, s *SolicitudPago, m PedidoCobro) error
	TienePagoActivo(ctx context.Context, pagoID uint) (bool, error)
	UltimoPagoDe(ctx context.Context, pagoID uint) (SolicitudPago, error)
	ResolverSolicitud(ctx context.Context, m CobroResuelto) (SolicitudPago, bool, error)
}