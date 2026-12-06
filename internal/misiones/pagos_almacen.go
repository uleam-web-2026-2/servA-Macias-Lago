package misiones

import (
	"context"
	"encoding/json"
	"errors"

	"gorm.io/gorm"
)

type PagosAlmacen struct {
	DB *gorm.DB
}

func (a *PagosAlmacen) TienePagoActivo(ctx context.Context, pagoID uint) (bool, error) {
	var count int64
	err := a.DB.WithContext(ctx).
		Model(&SolicitudPago{}).
		Where("pago_id = ? AND estado IN ?", pagoID, []string{PagoColaPendiente, PagoColaAprobado}).
		Count(&count).Error
	return count > 0, err
}

func (a *PagosAlmacen) UltimoPagoDe(ctx context.Context, pagoID uint) (SolicitudPago, error) {
	var sol SolicitudPago
	err := a.DB.WithContext(ctx).
		Where("pago_id = ?", pagoID).
		Order("id DESC").
		First(&sol).Error
	return sol, err
}

func (a *PagosAlmacen) PedirCobro(ctx context.Context, s *SolicitudPago, m PedidoCobro) error {
	cuerpo, err := json.Marshal(m)
	if err != nil {
		return err
	}
	return a.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(s).Error; err != nil {
			return err
		}
		return tx.Exec(
			"INSERT INTO cola.mensajes (tema, cuerpo) VALUES (?, ?)",
			TemaCobroPedido,
			string(cuerpo),
		).Error
	})
}

func (a *PagosAlmacen) ResolverSolicitud(ctx context.Context, m CobroResuelto) (SolicitudPago, bool, error) {
	var sol SolicitudPago
	err := a.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("clave = ?", m.Clave).First(&sol).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil
			}
			return err
		}
		res := tx.Model(&SolicitudPago{}).
			Where("clave = ? AND estado = ?", m.Clave, PagoColaPendiente).
			Updates(map[string]any{
				"estado":        m.Estado,
				"monto_cobrado": m.MontoCobrado,
				"motivo":        m.Motivo,
			})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected > 0 {
			sol.Estado = m.Estado
			sol.MontoCobrado = m.MontoCobrado
			sol.Motivo = m.Motivo
		}
		return nil
	})
	if err != nil {
		return SolicitudPago{}, false, err
	}
	if sol.Clave == "" {
		return SolicitudPago{}, false, nil
	}
	return sol, sol.Estado == m.Estado && m.Estado != PagoColaPendiente, nil
}