// Le nombre de spectateurs du live en cours, écrit partout de la même façon. Hors live, rien ne s'affiche.
import { agree } from '../../core/format'
import { useViewers } from './useViewers'

export function Viewers({ count, dot = true }: { count: number; dot?: boolean }) {
  return <span className="viewers">{dot && <span className="status-dot" aria-hidden />}{agree(count, `${count.toLocaleString('fr-FR')} spectateur(s)`)}</span>
}

export function LiveViewers() {
  const count = useViewers()
  return count === null ? null : <Viewers count={count} />
}
