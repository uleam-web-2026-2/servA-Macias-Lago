package herramientas

import (
	"context"
	"net/http"
	"strconv"

	"github.com/modelcontextprotocol/go-sdk/auth"
	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/uleam-web-2026-2/servA-Macias-Lago/internal/sesion"
)

func Manejador(srv *mcp.Server, tokens *sesion.Tokens) http.Handler {
	verificar := func(_ context.Context, token string, _ *http.Request) (*auth.TokenInfo, error) {
		s, err := tokens.Leer(token)
		if err != nil {
			return nil, auth.ErrInvalidToken
		}
		return &auth.TokenInfo{
			UserID: strconv.Itoa(int(s.UsuarioID)),
			Extra:  map[string]any{"sesion": s},
		}, nil
	}
	guardia := auth.RequireBearerToken(verificar, &auth.RequireBearerTokenOptions{
		AllowMissingExpiration: true,
	})
	transporte := mcp.NewStreamableHTTPHandler(func(*http.Request) *mcp.Server { return srv },
		&mcp.StreamableHTTPOptions{
			Stateless:                  true,
			DisableLocalhostProtection: true,
		})
	return tokenEnLaDireccion(guardia(transporte))
}

func tokenEnLaDireccion(siguiente http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if t := r.URL.Query().Get("token"); t != "" && r.Header.Get("Authorization") == "" {
			r = r.Clone(r.Context())
			r.Header.Set("Authorization", "Bearer "+t)
		}
		siguiente.ServeHTTP(w, r)
	})
}
