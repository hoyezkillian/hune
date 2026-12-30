package shortcuts

import (
	"testing"
	"time"
)

// Sur un vrai Windows : poser un raccourci, l'appuyer, puis le retirer.
func TestRealHotkeys(t *testing.T) {
	got := make(chan Combo, 4)
	kb := newKeyboard(func(c Combo) { got <- c })
	both := make(chan Combo, 4)
	other := newKeyboard(func(c Combo) { both <- c })
	combo, err := ParseCombo("Ctrl+Shift+F20")
	if err != nil {
		t.Fatal(err)
	}
	if failed := kb.Set([]Combo{combo}); len(failed) != 0 {
		t.Fatalf("refusé : %v", failed)
	}
	if err := other.Set([]Combo{combo})[combo]; err != errShared {
		t.Fatalf("déjà pris par un autre logiciel : %v", err)
	}

	press := func() {
		for _, k := range []uintptr{0x11, 0x10, uintptr(combo.VK)} {
			procKeybdEvent.Call(k, 0, 0, 0)
		}
		time.Sleep(60 * time.Millisecond) // un vrai doigt reste au moins ce temps-là
		for _, k := range []uintptr{uintptr(combo.VK), 0x10, 0x11} {
			procKeybdEvent.Call(k, 0, 2, 0) // KEYEVENTF_KEYUP
		}
	}
	press()
	select {
	case c := <-got:
		if c != combo {
			t.Fatalf("%+v", c)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("l’appui n’est pas arrivé")
	}
	select {
	case <-both: // touche partagée : l'autre logiciel réagit aussi
	case <-time.After(3 * time.Second):
		t.Fatal("la touche partagée n’est pas arrivée")
	}
	other.Set(nil)

	kb.Set(nil)
	press()
	select {
	case <-got:
		t.Fatal("raccourci retiré, mais toujours actif")
	case <-time.After(500 * time.Millisecond):
	}
	if failed := other.Set([]Combo{combo}); len(failed) != 0 {
		t.Fatalf("devrait être libre : %v", failed)
	}
	other.Set(nil)
}

// Des touches seules, F12 comprise : Windows la refuse souvent, Hune la reçoit quand même, une seule fois.
func TestAnyKeyAlone(t *testing.T) {
	got := make(chan Combo, 8)
	kb := newKeyboard(func(c Combo) { got <- c })
	var all []Combo
	for _, s := range []string{"F4", "F12", "F13", "MediaPlay", "Key222"} {
		c, err := ParseCombo(s)
		if err != nil {
			t.Fatal(err)
		}
		all = append(all, c)
	}
	if failed := kb.Set(all); len(failed) != 0 {
		t.Fatalf("refusé : %v", failed)
	}
	defer kb.Set(nil)
	time.Sleep(50 * time.Millisecond)
	for _, want := range all {
		if err := kb.Tap(want); err != nil {
			t.Fatal(err)
		}
		select {
		case c := <-got:
			if c != want {
				t.Fatalf("%+v au lieu de %+v", c, want)
			}
		case <-time.After(3 * time.Second):
			t.Fatalf("%+v n’est pas arrivée", want)
		}
	}
	time.Sleep(200 * time.Millisecond)
	if len(got) != 0 {
		t.Fatalf("appuis en trop : %d", len(got))
	}
}
