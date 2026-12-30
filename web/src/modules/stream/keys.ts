// Lire et afficher des raccourcis. L'agent garde « Ctrl+Shift+1 » (agent/internal/shortcuts/keys.go)
// et vérifie lui-même que la combinaison convient.
import type { ShortcutAction } from '../../core/types'

const modifiers = [16, 17, 18, 91, 92, 225] // Maj, Ctrl, Alt, Windows, AltGr
const byCode: Record<number, string> = {
  8: 'Backspace', 9: 'Tab', 13: 'Enter', 19: 'Pause', 20: 'CapsLock', 32: 'Space', 33: 'PageUp', 34: 'PageDown', 35: 'End', 36: 'Home', 37: 'Left', 38: 'Up', 39: 'Right', 40: 'Down', 44: 'PrintScreen', 45: 'Insert', 46: 'Delete', 93: 'Menu', 144: 'NumLock', 145: 'ScrollLock',
  166: 'BrowserBack', 167: 'BrowserForward', 168: 'BrowserRefresh', 169: 'BrowserStop', 170: 'BrowserSearch', 171: 'BrowserFavorites', 172: 'BrowserHome',
  173: 'VolumeMute', 174: 'VolumeDown', 175: 'VolumeUp', 176: 'MediaNext', 177: 'MediaPrevious', 178: 'MediaStop', 179: 'MediaPlay', 180: 'LaunchMail', 181: 'LaunchMedia', 182: 'LaunchApp1', 183: 'LaunchApp2',
}
// Codes sans touche derrière : souris, Échap, caractère écrit par un autre programme.
const noKey = (code: number) => code < 8 || code > 254 || code === 27 || (code >= 160 && code <= 165) || code === 229 || code === 231

type Press = Pick<KeyboardEvent, 'code' | 'keyCode' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>

/** Touches enfoncées → « Ctrl+Shift+1 ». null tant qu'il n'y a que Ctrl, Alt ou Maj ; '' si la touche ne convient pas. */
export function readKeys(e: Press): string | null {
  if (modifiers.includes(e.keyCode)) return null
  // keyCode, et non key : c'est le code de Windows, le même quelle que soit la disposition du clavier.
  const code = e.keyCode
  const pad = /^Numpad(\d|Multiply|Add|Subtract|Decimal|Divide)$/.exec(e.code)
  const key = pad ? `Num${pad[1]}`
    : (code >= 65 && code <= 90) || (code >= 48 && code <= 57) ? String.fromCharCode(code)
    : code >= 112 && code <= 135 ? `F${code - 111}`
    : byCode[code] ?? (noKey(code) ? '' : `Key${code}`) // ponctuation, ou touche en plus d'un clavier de jeu
  if (!key || e.metaKey) return ''
  return `${e.ctrlKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${key}`
}

const french: Record<string, string> = {
  Shift: 'Maj', Space: 'Espace', PageUp: 'Page haut', PageDown: 'Page bas', End: 'Fin', Home: 'Début', Left: '←', Up: '↑', Right: '→', Down: '↓', Insert: 'Inser', Delete: 'Suppr', ScrollLock: 'Arrêt défil',
  Backspace: 'Retour', Enter: 'Entrée', CapsLock: 'Verr. maj', PrintScreen: 'Impr. écran', NumLock: 'Verr. num',
  VolumeMute: 'Son coupé', VolumeDown: 'Son −', VolumeUp: 'Son +', MediaNext: 'Piste suivante', MediaPrevious: 'Piste précédente', MediaStop: 'Arrêt lecture', MediaPlay: 'Lecture',
  NumMultiply: 'Pavé ×', NumAdd: 'Pavé +', NumSubtract: 'Pavé −', NumDecimal: 'Pavé .', NumDivide: 'Pavé ÷',
}

// Ce qui est écrit sur une touche de ponctuation dépend du clavier : retenu au moment où on la choisit.
const NAMES = 'hune-key-names'
const keyNames = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(NAMES) ?? '{}') as Record<string, string> } catch { return {} }
}
export function rememberKey(keys: string, typed: string) {
  const name = keys.split('+').at(-1)!
  if (!/^Key\d+$/.test(name) || [...typed].length !== 1) return
  try { localStorage.setItem(NAMES, JSON.stringify({ ...keyNames(), [name]: typed })) } catch { /* navigation privée */ }
}

/** « Ctrl+Shift+1 » → ['Ctrl', 'Maj', '1'] */
export const showKeys = (keys: string) => keys.split('+').map((k) => {
  if (/^Key\d+$/.test(k)) return keyNames()[k] ?? `Touche ${k.slice(3)}`
  return french[k] ?? k.replace(/^Num(\d)$/, 'Pavé $1')
})

// Ce que tout le monde utilise ailleurs.
const everywhere = new Set(['A', 'C', 'V', 'X', 'Z', 'Y', 'S', 'F', 'P', 'K', 'N', 'T', 'W', 'R'].map((k) => `Ctrl+${k}`).concat('Alt+F4', 'Alt+Tab', 'Alt+Space'))
const typing = /^(?:[A-Z\d]|Key\d+|Space|Enter|Tab|Backspace|Delete|Left|Right|Up|Down|Home|End|PageUp|PageDown)$/

/** Ce que la personne perd avec ces touches, '' si rien de gênant. On prévient, puis elle choisit. */
export function warnKeys(keys: string): string {
  const alone = keys.replace('Shift+', '')
  if (everywhere.has(keys)) return 'Ces touches servent partout dans Windows. Tant que Hune est ouvert, elles ne feront plus que ça.'
  if (typing.test(alone)) return 'Tu ne pourras plus écrire ni naviguer avec cette touche tant que Hune est ouvert.'
  if (/^Ctrl\+Alt\+(?:\d|E)$/.test(keys)) return 'Sur un clavier français, ces touches écrivent @, # ou €. Tant que Hune est ouvert, elles ne le feront plus.'
  return ''
}

/** Des touches pour commencer : une par scène, une pour le micro. Rien n'est remplacé. */
export function suggestKeys(actions: ShortcutAction[]): Record<string, string> {
  const used = new Set(actions.map((a) => a.keys).filter(Boolean))
  const out: Record<string, string> = {}
  const give = (a: ShortcutAction | undefined, keys: string) => {
    if (a && !a.keys && !a.missing && !used.has(keys)) out[a.id] = keys
  }
  actions.filter((a) => a.group === 'scene').slice(0, 9).forEach((a, i) => give(a, `Ctrl+Shift+${i + 1}`))
  give(actions.find((a) => a.group === 'sound' && a.mic), 'Ctrl+Alt+M')
  return out
}
