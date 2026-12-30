// « Tu fais quoi avec ton PC ? » : chaque réponse règle le menu, les couleurs proposées et la
// vue d'ensemble. Rien n'est supprimé : tout se change ensuite dans les Réglages.
import { moduleIds, type ModuleId } from '../../core/menu'
import type { PaletteId } from '../../core/palettes'
import { starters, type Placed } from '../overview/layout'

export const profileIds = ['games', 'stream', 'work', 'all'] as const
export type ProfileId = (typeof profileIds)[number]

export interface Profile {
  id: ProfileId
  label: string
  /** Ce que la personne y gagne, en quelques mots */
  sub: string
  /** Modules gardés dans le menu */
  modules: readonly ModuleId[]
  /** Couleurs proposées ; « hune » = noir et blanc */
  palette: PaletteId
}

export const profiles: readonly Profile[] = [
  {
    id: 'games', label: 'Je joue', sub: 'Des parties fluides et le bon jeu pour ce soir',
    modules: ['tidy', 'care', 'security', 'modes', 'tools', 'gaming'], palette: 'amethyst',
  },
  {
    id: 'stream', label: 'Je stream', sub: 'Ton live, ton chat et tes clips au même endroit',
    modules: ['tidy', 'care', 'security', 'modes', 'tools', 'gaming', 'stream', 'editor'], palette: 'dusk',
  },
  {
    id: 'work', label: 'Je travaille', sub: 'Un PC rangé, des fichiers prêts et à l’abri',
    modules: ['tidy', 'care', 'security', 'home', 'modes', 'tools'], palette: 'ocean',
  },
  {
    id: 'all', label: 'Un peu de tout', sub: 'Tout Hune, sans rien masquer',
    modules: moduleIds, palette: 'hune',
  },
]

export const profileOf = (id: ProfileId): Profile => profiles.find((p) => p.id === id) ?? profiles[3]

/** Les modules à masquer pour ce choix */
export const hiddenFor = (p: Profile): ModuleId[] => moduleIds.filter((id) => !p.modules.includes(id))

export const layoutFor = (p: Profile): Placed[] => starters[p.id].map((w) => ({ ...w }))

// ── Réponse gardée dans le navigateur ──
const KEY = 'hune-profile'

export function savedProfile(storage: Pick<Storage, 'getItem'> = localStorage): ProfileId | null {
  try {
    const raw = storage.getItem(KEY)
    return profileIds.find((id) => id === raw) ?? null
  } catch {
    return null
  }
}

export function saveProfile(id: ProfileId, storage: Pick<Storage, 'setItem'> = localStorage) {
  try {
    storage.setItem(KEY, id)
  } catch {
    /* navigation privée : vaut pour cette visite */
  }
}
