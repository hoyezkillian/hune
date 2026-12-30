// « Par quoi commencer ? » : six choses concrètes à faire tout de suite, dans les mots de tous les jours.
// Pensé pour quelqu'un qui ouvre Hune pour la première fois et ne connaît pas encore le menu.
import type { ReactNode } from 'react'
import { IconArchive, IconBolt, IconBroom, IconGamepad, IconShield, IconSliders, IconTwitch, IconWrench } from '../../components/icons'
import { isLive } from '../../core/api'
import { goTo } from '../../core/goto'
import type { ModuleId } from '../../core/menu'
import { usePrefs } from '../../core/prefs'
import { savedProfile, type ProfileId } from '../setup/profiles'
import { useBlock } from './blockContext'

interface Start { icon: ReactNode; text: string; hint: string; route: ModuleId | 'setup'; anchors?: string[] }

const starts = {
  slow: { icon: <IconBolt />, text: 'Mon PC rame', hint: 'Hune cherche pourquoi', route: 'care', anchors: ['slow'] },
  space: { icon: <IconBroom />, text: 'Faire de la place', hint: 'Tu choisis quoi supprimer', route: 'care', anchors: ['clean'] },
  message: { icon: <IconShield />, text: 'Vérifier un message louche', hint: 'Arnaque ou pas ? Colle-le', route: 'security', anchors: ['scam'] },
  tonight: { icon: <IconGamepad />, text: 'À quoi je joue ce soir ?', hint: 'Hune choisit dans tes jeux', route: 'gaming', anchors: ['tonight'] },
  live: { icon: <IconTwitch />, text: 'Préparer mon live', hint: 'Titre, jeu et scènes', route: 'stream', anchors: ['live', 'twitch-needed'] },
  video: { icon: <IconWrench />, text: 'Alléger une vidéo', hint: 'Pour l’envoyer sur Discord', route: 'tools', anchors: ['drop'] },
  backup: { icon: <IconArchive />, text: 'Mettre un dossier à l’abri', hint: 'Copié tout seul, régulièrement', route: 'home', anchors: ['backup-form', 'backups'] },
  accounts: { icon: <IconSliders />, text: 'Relier mes comptes', hint: 'Steam, Twitch, OBS', route: 'setup' },
} satisfies Record<string, Start>

/** Du plus utile au moins utile ; les six premiers dont le module est dans le menu s'affichent. */
const order: Record<ProfileId, (keyof typeof starts)[]> = {
  games: ['tonight', 'slow', 'accounts', 'space', 'video', 'message', 'backup'],
  stream: ['live', 'accounts', 'video', 'slow', 'space', 'message', 'tonight'],
  work: ['slow', 'space', 'message', 'backup', 'video', 'tonight', 'accounts'],
  all: ['slow', 'space', 'message', 'tonight', 'live', 'accounts', 'video', 'backup'],
}

export function GettingStarted({ onHide }: { onHide: () => void }) {
  const { hidden } = usePrefs()
  const hints = useBlock().shows('hints')
  const list = order[savedProfile() ?? 'all'].map((id): Start & { id: string } => ({ id, ...starts[id] }))
    .filter((s) => s.route === 'setup' || !hidden.includes(s.route)).slice(0, 6)
  return (
    <section className="card start" aria-labelledby="start-title">
      <div className="start-head">
        <h2 id="start-title">Par quoi commencer ?</h2>
        <p className="muted">{isLive ? 'Clique sur ce que tu veux faire.' : 'C’est une démo : clique partout, rien ne casse.'}</p>
        <button type="button" className="button button-sm" onClick={onHide}>Masquer</button>
      </div>
      <ul className="start-grid">
        {list.map((s) => (
          <li key={s.id}>
            <a href={`#/${s.route}`} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); goTo(s.route, s.anchors) }}>
              <span className="start-icon">{s.icon}</span>
              <span className="start-text"><b>{s.text}</b>{hints && <span>{s.hint}</span>}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
