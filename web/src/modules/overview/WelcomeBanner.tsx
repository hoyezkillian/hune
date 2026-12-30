// Haut de la vue d'ensemble : la hune sur sa mer, bonjour, et l'heure en grand.
// La mer est celle de l'Assistant (Lookout) : 15 images par seconde au plus, arrêtée quand on ne la voit pas.
import type { ReactNode } from 'react'
import { useNow } from '../../components/useNow'
import { mark } from '../../core/format'
import { Lookout } from '../assistant/Lookout'
import '../assistant/assistant.css'
import './welcome.css'

const evening = (hour: number) => hour < 5 || hour >= 18

export function WelcomeBanner({ name, problems, onShow, aside }: {
  /** Nom de la chaîne Twitch reliée ou du profil Steam, sinon rien */
  name?: string
  problems: number
  /** Montre la liste ; absent si elle est masquée de la page */
  onShow?: () => void
  aside?: ReactNode
}) {
  const now = useNow()
  const hello = evening(now.getHours()) ? 'Bonsoir' : 'Bonjour'
  return (
    <header className="page-head greet">
      <div className="greet-sea" aria-hidden><Lookout mood="idle" small={false} /></div>
      <div className="greet-text">
        <h1>{name ? `${hello} ${name}` : hello}</h1>
        <p className="page-intro">{problems ? `Tu as ${problems} point${mark(problems)} à vérifier. Le reste va bien.` : 'Tout va bien. La mer est calme.'}</p>
        <div className="greet-acts">
          <a className="button button-primary" href="#/assistant">Demander à Hune</a>
          {problems > 0 && onShow && <button type="button" className="button" onClick={onShow}>{problems > 1 ? `Voir les ${problems} points` : 'Voir le point'}</button>}
          {aside}
        </div>
      </div>
      <p className="greet-now">
        <time className="clock" dateTime={now.toISOString()}>{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
        <span className="cap">{now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </p>
    </header>
  )
}
