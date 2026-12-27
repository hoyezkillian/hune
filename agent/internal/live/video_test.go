package live

import (
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestVirtualCameraIsOnlyStoppedWhenHuneStartedIt(t *testing.T) {
	streaming := false
	srv := fakeOBS(t, "", &streaming)
	defer srv.Close()
	ctx := t.Context()
	m := New(filepath.Join(t.TempDir(), "live.json"), Deps{})
	m.obs = NewOBS(strings.TrimPrefix(srv.URL, "http://"), "")
	defer m.obs.Close()
	active := func() bool {
		t.Helper()
		var v struct {
			Active bool `json:"outputActive"`
		}
		if err := m.obs.Request(ctx, "GetVirtualCamStatus", nil, &v); err != nil {
			t.Fatal(err)
		}
		return v.Active
	}
	watch := func() bool {
		t.Helper()
		state, err := m.watchVideo(ctx, videoAsk{})
		if err != nil {
			t.Fatal(err)
		}
		return state == "busy"
	}

	if watch() || !active() {
		t.Fatal("la caméra devrait être allumée")
	}
	watch() // déjà allumée, mais toujours par Hune
	if m.checkVideo(ctx); !active() {
		t.Fatal("éteinte alors qu'une page regarde")
	}
	m.video.seen = time.Now().Add(-2 * videoIdle)
	if m.checkVideo(ctx); active() {
		t.Fatal("encore allumée sans personne devant")
	}

	// Allumée par l'utilisateur (pour Discord, par exemple) : Hune n'y touche pas.
	if err := m.obs.Request(ctx, "StartVirtualCam", nil, nil); err != nil {
		t.Fatal(err)
	}
	watch()
	m.video.seen = time.Now().Add(-2 * videoIdle)
	if m.checkVideo(ctx); !active() {
		t.Fatal("la caméra de l'utilisateur a été éteinte")
	}
	_ = m.obs.Request(ctx, "StopVirtualCam", nil, nil)

	watch()
	m.busyUntil = time.Now().Add(time.Minute) // OBS peine en plein live
	if !watch() || active() {
		t.Fatal("la vidéo devrait laisser la place au live")
	}
}

func TestVirtualCameraFailureIsNotRepeated(t *testing.T) {
	streaming := false
	srv := fakeOBS(t, "", &streaming)
	defer srv.Close()
	camBroken.Store(true)
	camStarts.Store(0)
	defer camBroken.Store(false)
	m := New(filepath.Join(t.TempDir(), "live.json"), Deps{})
	m.obs = NewOBS(strings.TrimPrefix(srv.URL, "http://"), "")
	defer m.obs.Close()
	ask := func(a videoAsk, want string, fails bool, starts int32) {
		t.Helper()
		if state, err := m.watchVideo(t.Context(), a); state != want || (err != nil) != fails || camStarts.Load() != starts {
			t.Fatalf("%+v : %q %v, %d demandes à OBS", a, state, err, camStarts.Load())
		}
	}
	ask(videoAsk{Open: true}, "off", false, 0) // la page lâche d'abord la caméra d'un OBS relancé
	ask(videoAsk{}, "", true, 1)
	ask(videoAsk{}, "", true, 1) // pas de nouvelle fenêtre d'erreur dans OBS
	camBroken.Store(false)
	ask(videoAsk{Again: true}, "on", false, 2)
	ask(videoAsk{Open: true}, "on", false, 2)
}
