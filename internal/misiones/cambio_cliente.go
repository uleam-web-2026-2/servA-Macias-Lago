package misiones

import (
	"crypto/rand"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"
)

const (
	MedioTarjeta  = "tarjeta"
	MedioEfectivo = "efectivo"
	MedioDeUna    = "deuna"

	DirectoPorConfirmar = "por_confirmar"
	DirectoConfirmado   = "confirmado"
	DirectoVencido      = "vencido"
	DirectoAnulado      = "anulado"
)

var (
	ErrYaPagado             = errors.New("este registro ya fue pagado")
	ErrPagoAnulado          = errors.New("el pago fue anulado porque el registro se canceló")
	ErrPagoVencido          = errors.New("el pago venció y ya no se puede confirmar")
	ErrComprobanteRequerido = errors.New("el número de comprobante es obligatorio")
)

type PagoDirecto struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	PagoID      uint      `gorm:"not null;index" json:"pago_id"`
	Medio       string    `gorm:"size:20;not null" json:"medio"`
	Referencia  string    `gorm:"size:64;uniqueIndex;not null" json:"referencia"`
	Comprobante string    `gorm:"size:64" json:"comprobante,omitempty"`
	Estado      string    `gorm:"size:20;not null" json:"estado"`
	CreadoEn    time.Time `json:"creado_en"`
	VenceEn     time.Time `json:"vence_en"`
}

func (PagoDirecto) TableName() string { return "pagos_directos" }

type RepositorioPagosDirectos interface {
	CrearPagoDirecto(p *PagoDirecto) error
	UltimoPagoDirecto(pagoID uint) (PagoDirecto, error)
	GuardarPagoDirecto(p *PagoDirecto) error
	ListarPagosDirectos() ([]PagoDirecto, error)
}

type PagosDirectosAlmacen struct {
	DB *gorm.DB
}

func (a *PagosDirectosAlmacen) CrearPagoDirecto(p *PagoDirecto) error {
	return a.DB.Create(p).Error
}

func (a *PagosDirectosAlmacen) UltimoPagoDirecto(pagoID uint) (PagoDirecto, error) {
	var p PagoDirecto
	err := a.DB.Where("pago_id = ?", pagoID).Order("id desc").First(&p).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return PagoDirecto{}, ErrNoExiste
	}
	return p, err
}

func (a *PagosDirectosAlmacen) GuardarPagoDirecto(p *PagoDirecto) error {
	return a.DB.Save(p).Error
}

func (a *PagosDirectosAlmacen) ListarPagosDirectos() ([]PagoDirecto, error) {
	var lista []PagoDirecto
	err := a.DB.Order("id asc").Find(&lista).Error
	return lista, err
}

func (s *Servicio) ConPagosDirectos(r RepositorioPagosDirectos) { s.directos = r }
func (s *Servicio) ConReloj(f func() time.Time)                 { s.reloj = f }

func (s *Servicio) ahora() time.Time {
	if s.reloj != nil {
		return s.reloj()
	}
	return time.Now()
}

func (s *Servicio) iniciarPagoDirecto(q Quien, pagoID uint, medio string, duracion time.Duration) (PagoDirecto, error) {
	pago, err := s.repo.BuscarPago(pagoID)
	if err != nil {
		return PagoDirecto{}, err
	}
	if !q.Administra && pago.UsuarioID != q.UsuarioID {
		return PagoDirecto{}, ErrNoEsSuya
	}
	if pago.Estado == "completado" {
		return PagoDirecto{}, ErrYaPagado
	}
	if pago.Estado == "rechazado" {
		return PagoDirecto{}, fmt.Errorf("%w: un registro rechazado no se puede pagar", ErrTransicion)
	}

	ahora := s.ahora()
	if ultimo, err := s.directos.UltimoPagoDirecto(pagoID); err == nil {
		if ultimo.Estado == DirectoConfirmado {
			return PagoDirecto{}, ErrYaPagado
		}
		if ultimo.Estado == DirectoPorConfirmar {
			if ahora.Before(ultimo.VenceEn) {
				return PagoDirecto{}, ErrPagoEnCurso
			}
			ultimo.Estado = DirectoVencido
			_ = s.directos.GuardarPagoDirecto(&ultimo)
		}
	}

	pd := PagoDirecto{
		PagoID:     pagoID,
		Medio:      medio,
		Referencia: strings.ToUpper(medio) + "-" + rand.Text()[:10],
		Estado:     DirectoPorConfirmar,
		CreadoEn:   ahora,
		VenceEn:    ahora.Add(duracion),
	}
	if err := s.directos.CrearPagoDirecto(&pd); err != nil {
		return PagoDirecto{}, err
	}
	return pd, nil
}

func (s *Servicio) PagarEnEfectivo(q Quien, pagoID uint) (PagoDirecto, error) {
	return s.iniciarPagoDirecto(q, pagoID, MedioEfectivo, 2*time.Hour)
}

func (s *Servicio) ConfirmarPagoDirecto(q Quien, pagoID uint, comprobante string) (PagoDirecto, error) {
	if !q.Administra {
		return PagoDirecto{}, fmt.Errorf("%w: solo quien administra confirma pagos", ErrSinPermiso)
	}
	pago, err := s.repo.BuscarPago(pagoID)
	if err != nil {
		return PagoDirecto{}, err
	}
	pd, err := s.directos.UltimoPagoDirecto(pagoID)
	if err != nil {
		return PagoDirecto{}, err
	}
	if pago.Estado == "rechazado" || pd.Estado == DirectoAnulado {
		return PagoDirecto{}, ErrPagoAnulado
	}
	if pago.Estado == "completado" || pd.Estado == DirectoConfirmado {
		return PagoDirecto{}, ErrYaPagado
	}
	if !s.ahora().Before(pd.VenceEn) {
		pd.Estado = DirectoVencido
		_ = s.directos.GuardarPagoDirecto(&pd)
		return PagoDirecto{}, ErrPagoVencido
	}
	comprobante = strings.TrimSpace(comprobante)
	if pd.Medio == MedioDeUna && comprobante == "" {
		return PagoDirecto{}, ErrComprobanteRequerido
	}

	pd.Estado = DirectoConfirmado
	pd.Comprobante = comprobante
	if err := s.directos.GuardarPagoDirecto(&pd); err != nil {
		return PagoDirecto{}, err
	}

	pago.Estado = "completado"
	if err := s.repo.GuardarPago(&pago); err != nil {
		return PagoDirecto{}, err
	}
	if s.avisos != nil {
		s.avisos.Enviar(strconv.Itoa(int(pago.UsuarioID)), Aviso{
			Tipo:   "pago_aprobado",
			ID:     pago.ID,
			Estado: pago.Estado,
		})
	}
	return pd, nil
}

func (s *Servicio) anularPagosPorConfirmar(pagoID uint) {
	if s.directos == nil {
		return
	}
	if pd, err := s.directos.UltimoPagoDirecto(pagoID); err == nil && pd.Estado == DirectoPorConfirmar {
		pd.Estado = DirectoAnulado
		_ = s.directos.GuardarPagoDirecto(&pd)
	}
}
func (s *Servicio) PagarConDeUna(q Quien, pagoID uint) (PagoDirecto, error) {
	return s.iniciarPagoDirecto(q, pagoID, MedioDeUna, 24*time.Hour)
}

func (s *Servicio) ListarPagosDirectos() ([]PagoDirecto, error) {
	if s.directos == nil {
		return nil, nil
	}
	return s.directos.ListarPagosDirectos()
}
