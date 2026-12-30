package shortcuts

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
)

// Combo : une combinaison de touches, avec les codes de Windows.
type Combo struct {
	Mods uint32
	VK   uint32
}

// Valeurs de RegisterHotKey (winuser.h).
const (
	modAlt   = 0x1
	modCtrl  = 0x2
	modShift = 0x4
)

var named = map[string]uint32{
	"Space": 0x20, "PageUp": 0x21, "PageDown": 0x22, "End": 0x23, "Home": 0x24,
	"Left": 0x25, "Up": 0x26, "Right": 0x27, "Down": 0x28, "Insert": 0x2D, "Delete": 0x2E,
	"Pause": 0x13, "ScrollLock": 0x91, "Backspace": 0x08, "Tab": 0x09, "Enter": 0x0D, "CapsLock": 0x14, "PrintScreen": 0x2C, "Menu": 0x5D, "NumLock": 0x90,
	"BrowserBack": 0xA6, "BrowserForward": 0xA7, "BrowserRefresh": 0xA8, "BrowserStop": 0xA9, "BrowserSearch": 0xAA, "BrowserFavorites": 0xAB, "BrowserHome": 0xAC,
	"VolumeMute": 0xAD, "VolumeDown": 0xAE, "VolumeUp": 0xAF, "MediaNext": 0xB0, "MediaPrevious": 0xB1, "MediaStop": 0xB2, "MediaPlay": 0xB3,
	"LaunchMail": 0xB4, "LaunchMedia": 0xB5, "LaunchApp1": 0xB6, "LaunchApp2": 0xB7,
	"NumMultiply": 0x6A, "NumAdd": 0x6B, "NumSubtract": 0x6D, "NumDecimal": 0x6E, "NumDivide": 0x6F,
}

// vkF12 : Windows la garde pour les développeurs et refuse souvent de la donner (keyboard_windows.go).
const vkF12 = 0x7B

// plain dit si ce code peut s'écrire « Key186 » : une touche sans nom ici (ponctuation, touche en plus
// d'un clavier de jeu). Souris, Échap, Ctrl, Alt, Maj et Windows n'en sont pas.
func plain(vk uint32) bool {
	switch {
	case vk < 0x08 || vk > 0xFE, vk == 0x1B, vk >= 0x10 && vk <= 0x12, vk == 0x5B || vk == 0x5C, vk >= 0xA0 && vk <= 0xA5, vk == 0xE5 || vk == 0xE7:
		return false
	case vk >= '0' && vk <= '9' || vk >= 'A' && vk <= 'Z' || vk >= 0x60 && vk <= 0x69 || vk >= 0x70 && vk <= 0x87:
		return false
	}
	for _, v := range named {
		if v == vk {
			return false
		}
	}
	return true
}

// ParseCombo lit « Ctrl+Shift+1 », tel que la page l'écrit : Ctrl, Alt, Shift dans cet ordre,
// puis une seule touche. Toutes conviennent (choix du propriétaire) : la page prévient avant de
// garder une touche qui sert à écrire. Ne sont refusées que celles qui n'arriveraient jamais ici.
func ParseCombo(s string) (Combo, error) {
	var c Combo
	rest := s
	for _, m := range []struct {
		name string
		bit  uint32
	}{{"Ctrl+", modCtrl}, {"Alt+", modAlt}, {"Shift+", modShift}} {
		if after, ok := strings.CutPrefix(rest, m.name); ok {
			rest, c.Mods = after, c.Mods|m.bit
		}
	}
	switch {
	case named[rest] != 0:
		c.VK = named[rest]
	case len(rest) == 1 && (rest[0] >= 'A' && rest[0] <= 'Z' || rest[0] >= '0' && rest[0] <= '9'):
		c.VK = uint32(rest[0])
	case len(rest) == 4 && strings.HasPrefix(rest, "Num") && rest[3] >= '0' && rest[3] <= '9':
		c.VK = 0x60 + uint32(rest[3]-'0')
	case strings.HasPrefix(rest, "F"):
		n, err := strconv.Atoi(rest[1:])
		if err != nil || n < 1 || n > 24 || rest != fmt.Sprintf("F%d", n) {
			return c, errors.New("cette touche ne peut pas servir de raccourci")
		}
		c.VK = 0x70 + uint32(n-1)
	case strings.HasPrefix(rest, "Key"):
		n, err := strconv.ParseUint(rest[3:], 10, 8)
		if err != nil || rest != fmt.Sprintf("Key%d", n) || !plain(uint32(n)) {
			return c, errors.New("cette touche ne peut pas servir de raccourci")
		}
		c.VK = uint32(n)
	default:
		return c, errors.New("cette touche ne peut pas servir de raccourci")
	}
	switch {
	case s == "Ctrl+Alt+Delete":
		return c, errors.New("Windows garde ces touches pour lui : choisis-en d’autres")
	case c.Mods&modShift != 0 && strings.HasPrefix(rest, "Num") && rest != "NumLock":
		// Windows change la touche du pavé numérique quand Maj est enfoncée : elle n'arriverait jamais.
		return c, errors.New("le pavé numérique ne marche pas avec Maj : utilise Ctrl ou Alt")
	}
	return c, nil
}
