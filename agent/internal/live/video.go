package live

// La vraie vidéo d'OBS dans la page. OBS sait se faire passer pour une webcam (« caméra
// virtuelle ») : le navigateur la lit comme n'importe quelle caméra, à la qualité et au rythme
// du live, sans image à compresser une par une. Elle montre la scène affichée ; une scène qu'on
// prépare passe par les images de scenes_routes.go.

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/hoyezkillian/hune/agent/internal/httpx"
)

// videoIdle : sans page qui la regarde, Hune éteint la caméra virtuelle qu'il a allumée.
const videoIdle = 2 * time.Minute

// videoRest : après un échec, Hune ne redemande plus tout seul. Chaque demande refusée ouvre une
// fenêtre d'erreur dans OBS, qui attend un clic.
const videoRest = 10 * time.Minute

var errVideo = errors.New("OBS n’a pas pu allumer sa caméra virtuelle, tu vois des images à la place. Si OBS s’est arrêté d’un coup, ferme-le complètement, relance-le, puis réessaie")

type videoState struct {
	failed time.Time // dernier refus d'OBS
	ours   bool      // allumée par Hune : une caméra allumée par l'utilisateur n'est jamais éteinte
	seen   time.Time // dernière page qui la regardait
}

// hasVideo : la page peut lire cette caméra si OBS est sur ce PC et sait en créer une.
func (m *Module) hasVideo(ctx context.Context) bool {
	m.mu.Lock()
	addr := m.s.OBSAddr
	m.mu.Unlock()
	return onThisPC(addr) && m.obs.Request(ctx, "GetVirtualCamStatus", nil, nil) == nil
}

// videoAsk : ce que dit la page.
type videoAsk struct {
	Open  bool `json:"open"`  // elle a déjà la caméra ouverte
	Again bool `json:"again"` // la personne vient de cliquer
}

// watchVideo allume la caméra virtuelle au besoin. La page rappelle toutes les 10 s tant
// qu'elle regarde. "busy" : OBS peine en plein live, la vidéo attendra. "off" : la caméra s'est
// éteinte (OBS relancé) alors que la page la tient encore : elle montre une image figée, et sous
// Windows elle empêche OBS de rallumer. La page lâche d'abord, puis redemande.
func (m *Module) watchVideo(ctx context.Context, ask videoAsk) (state string, err error) {
	m.mu.Lock()
	busy, resting := time.Now().Before(m.busyUntil), time.Since(m.video.failed) < videoRest
	m.mu.Unlock()
	if busy {
		m.stopVideo(ctx)
		return "busy", nil
	}
	active, err := m.videoOn(ctx)
	if err != nil {
		return "", err
	}
	if !active {
		switch {
		case ask.Open:
			return "off", nil
		case resting && !ask.Again:
			return "", errVideo
		}
		err := m.obs.Request(ctx, "StartVirtualCam", nil, nil)
		// OBS répond avant d'avoir essayé : seul son état dit si la caméra s'est allumée.
		on := false
		for i := 0; err == nil && !on && i < 12; i++ {
			if i > 0 {
				time.Sleep(250 * time.Millisecond)
			}
			on, err = m.videoOn(ctx)
		}
		m.mu.Lock()
		m.video.failed = time.Time{}
		if !on {
			m.video.failed = time.Now()
		}
		m.mu.Unlock()
		if !on {
			return "", errVideo
		}
	}
	m.mu.Lock()
	m.video.ours = m.video.ours || !active
	m.video.seen = time.Now()
	m.mu.Unlock()
	return "on", nil
}

func (m *Module) videoOn(ctx context.Context) (bool, error) {
	var v struct {
		Active bool `json:"outputActive"`
	}
	err := m.obs.Request(ctx, "GetVirtualCamStatus", nil, &v)
	return v.Active, err
}

// stopVideo éteint la caméra virtuelle si c'est Hune qui l'a allumée.
func (m *Module) stopVideo(ctx context.Context) {
	m.mu.Lock()
	ours := m.video.ours
	m.video.ours = false
	m.mu.Unlock()
	if ours {
		_ = m.obs.Request(ctx, "StopVirtualCam", nil, nil)
	}
}

func (m *Module) checkVideo(ctx context.Context) {
	m.mu.Lock()
	idle := time.Since(m.video.seen) > videoIdle || time.Now().Before(m.busyUntil)
	m.mu.Unlock()
	if idle {
		m.stopVideo(ctx)
	}
}

func (m *Module) videoRoutes(add func(string, http.HandlerFunc)) {
	add("POST /api/live/obs/video", func(w http.ResponseWriter, r *http.Request) {
		var ask videoAsk
		if !httpx.Decode(w, r, 1024, &ask) {
			return
		}
		state, err := m.watchVideo(r.Context(), ask)
		if err != nil {
			httpx.Error(w, http.StatusBadGateway, err.Error())
			return
		}
		httpx.JSON(w, map[string]string{"state": state})
	})
}
