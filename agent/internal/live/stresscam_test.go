package live

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

// Caméra virtuelle après un OBS arrêté net, avec un lecteur (ffmpeg) resté ouvert.
func TestStressCam(t *testing.T) {
	exe := os.Getenv("HUNE_TEST_OBS_EXE")
	if exe == "" {
		t.Skip()
	}
	ctx := context.Background()
	launch := func() *exec.Cmd {
		c := exec.Command(exe, "--multi", "--disable-shutdown-check", "--minimize-to-tray")
		c.Dir = filepath.Dir(exe)
		if err := c.Start(); err != nil {
			t.Fatal(err)
		}
		return c
	}
	o := &OBS{}
	o.Configure("127.0.0.1:4455", "")
	ready := func() {
		for range 60 {
			o.Configure("127.0.0.1:4455", "")
			if o.Request(ctx, "GetSceneList", nil, nil) == nil {
				return
			}
			time.Sleep(time.Second)
		}
		t.Fatal("OBS ne répond pas")
	}
	start := func(when string) {
		err := o.Request(ctx, "StartVirtualCam", nil, nil)
		time.Sleep(3 * time.Second)
		var v struct {
			Active bool `json:"outputActive"`
		}
		e2 := o.Request(ctx, "GetVirtualCamStatus", nil, &v)
		t.Logf("%s : demande=%v, allumée=%v (%v)", when, err, v.Active, e2)
	}
	read := func() *exec.Cmd {
		c := exec.Command("ffmpeg", "-hide_banner", "-loglevel", "warning", "-f", "dshow", "-i", "video=OBS Virtual Camera", "-f", "null", "-")
		c.Stderr = os.Stderr
		if err := c.Start(); err != nil {
			t.Fatal(err)
		}
		time.Sleep(4 * time.Second)
		return c
	}
	obs := launch()
	ready()
	start("premier allumage")
	r := read()
	_ = obs.Process.Kill()
	_ = obs.Wait()
	time.Sleep(2 * time.Second)
	obs = launch()
	ready()
	start("OBS relancé, lecteur encore ouvert")
	out, _ := exec.Command("powershell", "-Command", "Get-Process obs64 | Format-List Id,MainWindowTitle,Responding").CombinedOutput()
	t.Logf("%s", out)
	start("deuxième essai, lecteur encore ouvert")
	_ = r.Process.Kill()
	_ = r.Wait()
	time.Sleep(time.Second)
	start("lecteur fermé")
	_ = obs.Process.Kill()
	_ = obs.Wait()
}
