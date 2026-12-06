package cola

import (
	"context"
	"database/sql"
	"log/slog"
	"time"
)

func Publicar(ctx context.Context, db *sql.DB, tema, cuerpo string) error {
	_, err := db.ExecContext(ctx,
		"INSERT INTO cola.mensajes (tema, cuerpo) VALUES ($1, $2)",
		tema, cuerpo,
	)
	return err
}

func Escuchar(ctx context.Context, db *sql.DB, tema string, intervalo time.Duration, atender func(context.Context, []byte) error) {
	if intervalo <= 0 {
		intervalo = 2 * time.Second
	}
	ticker := time.NewTicker(intervalo)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := procesarUno(ctx, db, tema, atender); err != nil {
				slog.Error("cola escuchar", "tema", tema, "error", err)
			}
		}
	}
}

func procesarUno(ctx context.Context, db *sql.DB, tema string, atender func(context.Context, []byte) error) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var id int64
	var cuerpo []byte
	err = tx.QueryRowContext(ctx, `
		SELECT id, cuerpo
		FROM cola.mensajes
		WHERE tema = $1 AND procesado_en IS NULL
		ORDER BY id
		LIMIT 1
		FOR UPDATE SKIP LOCKED
	`, tema).Scan(&id, &cuerpo)
	if err == sql.ErrNoRows {
		return nil
	}
	if err != nil {
		return err
	}

	if err := atender(ctx, cuerpo); err != nil {
		return err
	}

	if _, err := tx.ExecContext(ctx,
		"UPDATE cola.mensajes SET procesado_en = now() WHERE id = $1",
		id,
	); err != nil {
		return err
	}

	return tx.Commit()
}