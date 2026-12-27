package live

import (
	"bytes"
	"context"
	"fmt"
	"image"
	"image/png"
	"math/rand"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"
)

// Essai de choc : HUNE_TEST_STRESS=raw|hune, HUNE_TEST_MEDIA=fichier vidéo ou GIF.
func TestStressRealOBS(t *testing.T) {
	how := os.Getenv("HUNE_TEST_STRESS")
	if how == "" {
		t.Skip()
	}
	o := &OBS{decorDir: filepath.Join(t.TempDir(), "obs-images")}
	o.Configure(os.Getenv("HUNE_TEST_OBS"), os.Getenv("HUNE_TEST_OBS_PASSWORD"))
	defer o.Close()
	ctx := context.Background()
	req := func(name string, in map[string]any) {
		if err := o.Request(ctx, name, in, nil); err != nil {
			t.Fatalf("%s : %v", name, err)
		}
	}
	id := time.Now().Format("150405")
	scene, cam := "Choc "+id, "Cam choc "+id
	_ = o.Request(ctx, "RemoveScene", map[string]any{"sceneName": scene}, nil)
	_ = o.Request(ctx, "RemoveInput", map[string]any{"inputName": cam}, nil)
	time.Sleep(300 * time.Millisecond)
	req("CreateScene", map[string]any{"sceneName": scene})
	req("CreateInput", map[string]any{"sceneName": scene, "inputName": cam, "inputKind": "ffmpeg_source", "inputSettings": map[string]any{"local_file": os.Getenv("HUNE_TEST_MEDIA"), "looping": true}})
	req("SetCurrentProgramScene", map[string]any{"sceneName": scene})
	defer o.Request(ctx, "RemoveScene", map[string]any{"sceneName": scene}, nil)
	defer o.Request(ctx, "RemoveInput", map[string]any{"inputName": cam}, nil)
	if os.Getenv("HUNE_TEST_CAM") != "" {
		if err := o.Request(ctx, "StartVirtualCam", nil, nil); err != nil {
			t.Log("caméra virtuelle :", err)
		}
	}
	time.Sleep(2 * time.Second)
	view := &OBS{}
	view.Configure(os.Getenv("HUNE_TEST_OBS"), os.Getenv("HUNE_TEST_OBS_PASSWORD"))
	defer view.Close()
	stop := make(chan struct{})
	defer close(stop)
	go func() { // la page demande des images pendant ce temps
		for {
			select {
			case <-stop:
				return
			default:
				_, _ = view.Shot(ctx, scene, 960)
			}
		}
	}()
	tr := transform{SourceWidth: 1280, SourceHeight: 720, ScaleX: 1, ScaleY: 1, CropLeft: 280, CropRight: 280}
	img := image.NewRGBA(image.Rect(0, 0, 1280, 720))
	for i := range img.Pix {
		img.Pix[i] = byte(rand.Intn(256))
	}
	var buf bytes.Buffer
	_ = png.Encode(&buf, img)
	photo := buf.Bytes()
	secs := 50 * time.Second
	n := 0
	for end := time.Now().Add(secs); time.Now().Before(end); n++ {
		if how == "raw" {
			for _, f := range []string{filterCut, filterRing, filterShape} {
				_ = o.Request(ctx, "RemoveSourceFilter", map[string]any{"sourceName": cam, "filterName": f}, nil)
			}
			for _, f := range []string{filterCut, filterRing, filterShape} {
				_ = o.Request(ctx, "CreateSourceFilter", map[string]any{"sourceName": cam, "filterName": f, "filterKind": "mask_filter_v2", "filterSettings": map[string]any{"type": "mask_alpha_filter.effect"}}, nil)
			}
		} else {
			tr.ScaleX = 0.3 + rand.Float64()/2
			tr.ScaleY = tr.ScaleX
			d := []Decor{{Color: "#ffffff", Radius: 50, Border: 10 + rand.Intn(30), Opacity: 100}, {Color: "#ffffff", Radius: 50, Opacity: 100}, noDecor}[n%3]
			if err := o.decorate(ctx, cam, d, tr); err != nil {
				t.Fatalf("tour %d : %v", n, err)
			}
			if n%4 == 0 { // la photo derrière la webcam : posée, retouchée, enlevée
				items, err := o.sceneItems(ctx, scene)
				if err != nil {
					t.Fatalf("tour %d : %v", n, err)
				}
				at := slices.IndexFunc(items, func(r rawItem) bool { return r.Name == cam })
				change := BehindChange{Off: n%12 == 8}
				if !change.Off {
					change.Behind = Behind{Method: "green", Color: "green", Tolerance: 40}
					change.file = filepath.Join(o.decorDir, fmt.Sprintf("photo-%d.png", n))
					if err := os.WriteFile(change.file, photo, 0o600); err != nil {
						t.Fatal(err)
					}
				}
				if err := o.setBehind(ctx, scene, items[at], change); err != nil {
					t.Fatalf("tour %d, photo : %v", n, err)
				}
			}
		}
		var v any
		if err := o.Request(ctx, "GetVersion", nil, &v); err != nil {
			t.Fatalf("OBS ne répond plus au tour %d : %v", n, err)
		}
	}
	t.Logf("%d tours", n)
}
