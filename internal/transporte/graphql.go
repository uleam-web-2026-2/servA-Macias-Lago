package transporte

import (
	"encoding/json"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/misiones"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/respuesta"
	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

const MaxProfundidadGraphQL = 5

type GraphQL struct {
	Servicio *misiones.Servicio
}

func (g *GraphQL) Rutas(r chi.Router, tokens *sesion.Tokens) {
	soloAdmin := r.With(tokens.Autenticar, sesion.SoloRol(sesion.RolAdmin))
	soloAdmin.Post("/graphql", g.atender)
}

type peticionGraphQL struct {
	Query string `json:"query"`
}

func profundidadConsulta(q string) int {
	actual, max := 0, 0
	for _, ch := range q {
		if ch == '{' {
			actual++
			if actual > max {
				max = actual
			}
		} else if ch == '}' && actual > 0 {
			actual--
		}
	}
	return max
}

func (g *GraphQL) atender(w http.ResponseWriter, r *http.Request) {
	var req peticionGraphQL
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Query) == "" {
		respuesta.JSON(w, http.StatusBadRequest, map[string]any{
			"errors": []map[string]string{{"message": "consulta GraphQL inválida"}},
		})
		return
	}

	if profundidadConsulta(req.Query) > MaxProfundidadGraphQL {
		respuesta.JSON(w, http.StatusBadRequest, map[string]any{
			"errors": []map[string]string{{"message": "la consulta supera el límite máximo de profundidad (5)"}},
		})
		return
	}

	pideResumen := strings.Contains(req.Query, "resumenPagos")
	pidePaquetes := strings.Contains(req.Query, "pagosPorPaquete")
	if !pideResumen && !pidePaquetes {
		respuesta.JSON(w, http.StatusBadRequest, map[string]any{
			"errors": []map[string]string{{"message": "consulta no soportada; use resumenPagos o pagosPorPaquete"}},
		})
		return
	}

	pagos, err := g.Servicio.ListarPagos("")
	if err != nil {
		respuesta.JSON(w, http.StatusInternalServerError, map[string]any{
			"errors": []map[string]string{{"message": "error al consultar los pagos"}},
		})
		return
	}

	data := map[string]any{}

	if pideResumen {
		porEstado := map[string]*struct {
			Estado     string  `json:"estado"`
			Cantidad   int     `json:"cantidad"`
			MontoTotal float64 `json:"montoTotal"`
		}{}
		var totalMonto float64
		for _, p := range pagos {
			totalMonto += p.Monto
			item, ok := porEstado[p.Estado]
			if !ok {
				item = &struct {
					Estado     string  `json:"estado"`
					Cantidad   int     `json:"cantidad"`
					MontoTotal float64 `json:"montoTotal"`
				}{Estado: p.Estado}
				porEstado[p.Estado] = item
			}
			item.Cantidad++
			item.MontoTotal += p.Monto
		}
		listaEstados := make([]any, 0, len(porEstado))
		for _, v := range porEstado {
			listaEstados = append(listaEstados, v)
		}

		directos, _ := g.Servicio.ListarPagosDirectos()
		medioPorPago := map[uint]string{}
		for _, d := range directos {
			if d.Estado == misiones.DirectoConfirmado {
				medioPorPago[d.PagoID] = d.Medio
			}
		}
		porMedio := map[string]*struct {
			Medio      string  `json:"medio"`
			Cantidad   int     `json:"cantidad"`
			MontoTotal float64 `json:"montoTotal"`
		}{}
		for _, p := range pagos {
			medio := medioPorPago[p.ID]
			if medio == "" {
				medio = misiones.MedioTarjeta
			}
			item, ok := porMedio[medio]
			if !ok {
				item = &struct {
					Medio      string  `json:"medio"`
					Cantidad   int     `json:"cantidad"`
					MontoTotal float64 `json:"montoTotal"`
				}{Medio: medio}
				porMedio[medio] = item
			}
			item.Cantidad++
			item.MontoTotal += p.Monto
		}
		listaMedios := make([]any, 0, len(porMedio))
		for _, v := range porMedio {
			listaMedios = append(listaMedios, v)
		}

		data["resumenPagos"] = map[string]any{
			"totalPagos": len(pagos),
			"montoTotal": totalMonto,
			"porEstado":  listaEstados,
			"porMedio":   listaMedios,
		}
	}

	if pidePaquetes {
		paquetes, err := g.Servicio.ListarPaquetes()
		if err != nil {
			respuesta.JSON(w, http.StatusInternalServerError, map[string]any{
				"errors": []map[string]string{{"message": "error al consultar los paquetes"}},
			})
			return
		}
		nombres := map[uint]string{}
		for _, paq := range paquetes {
			nombres[paq.ID] = paq.Nombre
		}
		acum := map[uint]*struct {
			PaqueteID      uint    `json:"paqueteId"`
			Nombre         string  `json:"nombre"`
			Cantidad       int     `json:"cantidad"`
			TotalRecaudado float64 `json:"totalRecaudado"`
		}{}
		for _, p := range pagos {
			item, ok := acum[p.PaqueteGemasID]
			if !ok {
				nombre := nombres[p.PaqueteGemasID]
				if nombre == "" {
					nombre = "Paquete"
				}
				item = &struct {
					PaqueteID      uint    `json:"paqueteId"`
					Nombre         string  `json:"nombre"`
					Cantidad       int     `json:"cantidad"`
					TotalRecaudado float64 `json:"totalRecaudado"`
				}{PaqueteID: p.PaqueteGemasID, Nombre: nombre}
				acum[p.PaqueteGemasID] = item
			}
			item.Cantidad++
			item.TotalRecaudado += p.Monto
		}
		lista := make([]any, 0, len(acum))
		for _, v := range acum {
			lista = append(lista, v)
		}
		data["pagosPorPaquete"] = lista
	}

	respuesta.JSON(w, http.StatusOK, map[string]any{"data": data})
}
