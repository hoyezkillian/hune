package shortcuts

import (
	"errors"
	"runtime"
	"sync"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32               = windows.NewLazySystemDLL("user32.dll")
	procRegisterHotKey   = user32.NewProc("RegisterHotKey")
	procUnregisterHotKey = user32.NewProc("UnregisterHotKey")
	procGetMessage       = user32.NewProc("GetMessageW")
	procPeekMessage      = user32.NewProc("PeekMessageW")
	procPostThreadMsg    = user32.NewProc("PostThreadMessageW")
	procGetAsyncKeyState = user32.NewProc("GetAsyncKeyState")
	procKeybdEvent       = user32.NewProc("keybd_event")
)

const (
	wmHotkey    = 0x0312
	wmApply     = 0x8000 + 1 // WM_APP + 1 : de nouveaux raccourcis attendent
	modNoRepeat = 0x4000     // touche gardée enfoncée : un seul appui
	errorTaken  = windows.Errno(1409)
)

type message struct {
	Wnd     windows.HWND
	Message uint32
	WParam  uintptr
	LParam  uintptr
	Time    uint32
	Pt      struct{ X, Y int32 }
	Private uint32
}

type request struct {
	combos []Combo
	done   chan map[Combo]error
}

// winKeyboard demande les touches à Windows (RegisterHotKey) : seules les combinaisons
// choisies arrivent ici, Hune ne voit rien d'autre de ce qui est tapé.
type winKeyboard struct {
	mu     sync.Mutex
	thread uint32
	queue  chan request
}

func newKeyboard(press func(Combo)) keyboard {
	k := &winKeyboard{queue: make(chan request, 1)}
	ready := make(chan struct{})
	go k.loop(press, ready)
	<-ready
	return k
}

// Set remplace tous les raccourcis et rend ceux que Windows a refusés.
func (k *winKeyboard) Set(combos []Combo) map[Combo]error {
	k.mu.Lock()
	defer k.mu.Unlock()
	r := request{combos: combos, done: make(chan map[Combo]error, 1)}
	k.queue <- r
	if ok, _, _ := procPostThreadMsg.Call(uintptr(k.thread), wmApply, 0, 0); ok == 0 {
		<-k.queue
		failed := map[Combo]error{}
		for _, c := range combos {
			failed[c] = errors.New("Windows n’a pas répondu : relance Hune")
		}
		return failed
	}
	return <-r.done
}

func (k *winKeyboard) loop(press func(Combo), ready chan struct{}) {
	// Un raccourci appartient au thread qui l'a demandé : on reste sur le même.
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	k.thread = windows.GetCurrentThreadId()
	var m message
	procPeekMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0, 0) // crée la file de messages du thread
	close(ready)

	stop := func() {}
	var active []Combo // l'identifiant d'un raccourci est sa place dans la liste + 1
	for {
		r, _, _ := procGetMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(r) <= 0 {
			return
		}
		switch m.Message {
		case wmHotkey:
			if i := int(m.WParam) - 1; i >= 0 && i < len(active) {
				press(active[i])
			}
		case wmApply:
			req := <-k.queue
			for i := range active {
				procUnregisterHotKey.Call(0, uintptr(i+1))
			}
			stop()
			active = req.combos
			var watched []Combo
			failed := map[Combo]error{}
			for i, c := range active {
				ok, _, err := procRegisterHotKey.Call(0, uintptr(i+1), uintptr(c.Mods|modNoRepeat), uintptr(c.VK))
				if ok != 0 {
					continue
				}
				if c.VK != vkF12 {
					if !errors.Is(err, errorTaken) {
						failed[c] = errors.New("Windows refuse ce raccourci")
						continue
					}
					failed[c] = errShared
				}
				watched = append(watched, c)
			}
			stop = watch(watched, press)
			req.done <- failed
		}
	}
}

// watch : pour les touches que Windows ne veut pas donner (F12, ou déjà prise par un autre logiciel),
// demande à Windows, 100 fois par seconde, si ces touches-là, et aucune autre, sont enfoncées.
// Elles gardent aussi leur effet habituel.
func watch(combos []Combo, press func(Combo)) (stop func()) {
	if len(combos) == 0 {
		return func() {}
	}
	quit := make(chan struct{})
	go func() {
		t := time.NewTicker(10 * time.Millisecond)
		defer t.Stop()
		was := make([]bool, len(combos))
		for i, c := range combos {
			was[i] = held(c.VK) // déjà enfoncée : ce n'est pas un nouvel appui
		}
		for {
			select {
			case <-quit:
				return
			case <-t.C:
			}
			for i, c := range combos {
				now := held(c.VK)
				if now && !was[i] && mods() == c.Mods {
					press(c)
				}
				was[i] = now
			}
		}
	}()
	var once sync.Once
	return func() { once.Do(func() { close(quit) }) }
}

func held(vk uint32) bool {
	r, _, _ := procGetAsyncKeyState.Call(uintptr(vk))
	return r&0x8000 != 0
}

const modWin = 0x8

func mods() uint32 {
	var out uint32
	for _, m := range []struct{ vk, bit uint32 }{{0x11, modCtrl}, {0x12, modAlt}, {0x10, modShift}, {0x5B, modWin}, {0x5C, modWin}} {
		if held(m.vk) {
			out |= m.bit
		}
	}
	return out
}

func (k *winKeyboard) Tap(c Combo) error {
	procKeybdEvent.Call(uintptr(c.VK), 0, 0, 0)
	time.Sleep(60 * time.Millisecond)
	procKeybdEvent.Call(uintptr(c.VK), 0, 2, 0) // KEYEVENTF_KEYUP
	return nil
}
