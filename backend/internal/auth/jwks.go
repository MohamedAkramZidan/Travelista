package auth

import (
	"context"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"sync"
	"time"
)

// keyCache caches the realm signing keys so token validation does not fetch
// JWKS on every request. It refreshes after the TTL or when an unknown key id
// is seen (Keycloak rotates keys).
type keyCache struct {
	mu      sync.Mutex
	url     string
	keys    map[string]*rsa.PublicKey
	fetched time.Time
	ttl     time.Duration
}

func (s *Service) publicKey(ctx context.Context, kid string) (*rsa.PublicKey, error) {
	s.keys.mu.Lock()
	defer s.keys.mu.Unlock()

	if s.keys.url == "" {
		s.keys.url = fmt.Sprintf("%s/realms/%s/protocol/openid-connect/certs", s.cfg.URL, s.cfg.Realm)
		s.keys.ttl = 10 * time.Minute
	}
	if s.keys.keys != nil && time.Since(s.keys.fetched) < s.keys.ttl {
		if key, ok := s.keys.keys[kid]; ok {
			return key, nil
		}
	}

	if err := s.fetchKeysLocked(ctx); err != nil {
		return nil, err
	}
	if key, ok := s.keys.keys[kid]; ok {
		return key, nil
	}
	return nil, ErrInvalidToken
}

func (s *Service) fetchKeysLocked(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, s.keys.url, nil)
	if err != nil {
		return ErrUnavailable
	}
	resp, err := s.http.Do(req)
	if err != nil {
		return ErrUnavailable
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return ErrUnavailable
	}

	var payload struct {
		Keys []struct {
			Kid string `json:"kid"`
			Kty string `json:"kty"`
			N   string `json:"n"`
			E   string `json:"e"`
		} `json:"keys"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return ErrUnavailable
	}

	keys := make(map[string]*rsa.PublicKey, len(payload.Keys))
	for _, k := range payload.Keys {
		if k.Kty != "RSA" || k.N == "" || k.E == "" {
			continue
		}
		nBytes, err := base64.RawURLEncoding.DecodeString(k.N)
		if err != nil {
			continue
		}
		eBytes, err := base64.RawURLEncoding.DecodeString(k.E)
		if err != nil {
			continue
		}
		keys[k.Kid] = &rsa.PublicKey{
			N: new(big.Int).SetBytes(nBytes),
			E: int(new(big.Int).SetBytes(eBytes).Int64()),
		}
	}
	if len(keys) == 0 {
		return ErrUnavailable
	}

	s.keys.keys = keys
	s.keys.fetched = time.Now()
	return nil
}
