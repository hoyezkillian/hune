package live

// Préparer un live à l'avance : les scènes favorites (l'étoile dans HUNE Studio) et la description.
//
// Twitch n'a pas de description pour un live, seulement un titre et une catégorie. Celle de Hune
// part donc avec l'annonce Discord du prochain live, puis elle est oubliée.

import (
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/hoyezkillian/hune/agent/internal/httpx"
)

const (
	maxDescription = 500
	// Une description écrite hier n'annonce pas le live d'aujourd'hui.
	descriptionFor = 24 * time.Hour
	maxFavorites   = 50
	maxOrder       = 500
)

// Description : quelques mots pour le prochain live, avec leur heure.
type Description struct {
	Text string    `json:"text"`
	At   time.Time `json:"at"`
}

func (d Description) current(now time.Time) string {
	if d.Text == "" || now.Sub(d.At) > descriptionFor {
		return ""
	}
	return d.Text
}

// withDescription pose la description dans l'annonce : à la place de {description}, sinon à la fin.
func withDescription(message, description string) string {
	if strings.Contains(message, "{description}") {
		return strings.TrimSpace(strings.ReplaceAll(message, "{description}", description))
	}
	if description == "" {
		return message
	}
	return message + "\n\n" + description
}

// setFavorite ajoute ou retire une scène des favorites, dans l'ordre où on les a choisies.
func (m *Module) setFavorite(scene string, on bool) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	list := slices.DeleteFunc(slices.Clone(m.s.Favorites), func(s string) bool { return s == scene })
	if on {
		list = append(list, scene)
	}
	m.s.Favorites = list[:min(len(list), maxFavorites)]
	return m.saveLocked()
}

// renameScene garde l'étoile et la place d'une scène qui change de nom dans Hune.
func (m *Module) renameScene(from, to string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	changed := false
	for _, list := range []*[]string{&m.s.Favorites, &m.s.SceneOrder} {
		if i := slices.Index(*list, from); i >= 0 {
			*list = slices.Clone(*list)
			(*list)[i], changed = to, true
		}
	}
	if changed {
		_ = m.saveLocked()
	}
}

// arrange range des scènes dans l'ordre choisi. Celles qu'il ne connaît pas (créées depuis)
// viennent à la fin, dans l'ordre d'OBS.
func (m *Module) arrange(names []string) []string {
	m.mu.Lock()
	order := m.s.SceneOrder
	m.mu.Unlock()
	place := func(name string) int {
		if i := slices.Index(order, name); i >= 0 {
			return i
		}
		return len(order)
	}
	out := slices.Clone(names)
	slices.SortStableFunc(out, func(a, b string) int { return place(a) - place(b) })
	return out
}

func (m *Module) favorites() []string {
	m.mu.Lock()
	defer m.mu.Unlock()
	return append([]string{}, m.s.Favorites...)
}

func (m *Module) planRoutes(add func(string, http.HandlerFunc)) {
	add("PUT /api/live/obs/favorite", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Scene string `json:"scene"`
			On    bool   `json:"on"`
		}
		if !httpx.Decode(w, r, 4096, &in) {
			return
		}
		if in.Scene == "" {
			httpx.Error(w, http.StatusBadRequest, "scène inconnue")
			return
		}
		if err := m.setFavorite(in.Scene, in.On); err != nil {
			httpx.Error(w, http.StatusInternalServerError, "impossible d'enregistrer")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	add("PUT /api/live/obs/order", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Scenes []string `json:"scenes"`
		}
		if !httpx.Decode(w, r, 64<<10, &in) {
			return
		}
		if len(in.Scenes) > maxOrder || slices.Contains(in.Scenes, "") {
			httpx.Error(w, http.StatusBadRequest, "scène inconnue")
			return
		}
		m.mu.Lock()
		m.s.SceneOrder = in.Scenes
		err := m.saveLocked()
		m.mu.Unlock()
		m.quick.mu.Lock()
		m.quick.at = time.Time{} // le Stream Deck et le panneau suivent le même ordre
		m.quick.mu.Unlock()
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "impossible d'enregistrer")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	add("PUT /api/live/description", func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Description string `json:"description"`
		}
		if !httpx.Decode(w, r, 8192, &in) {
			return
		}
		text := strings.TrimSpace(in.Description)
		if len([]rune(text)) > maxDescription {
			httpx.Error(w, http.StatusBadRequest, "description trop longue (500 caractères au plus)")
			return
		}
		m.mu.Lock()
		m.desc = Description{Text: text, At: time.Now().UTC()}
		err := m.saveLocked()
		m.mu.Unlock()
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "impossible d'enregistrer")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
}
