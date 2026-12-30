// « En un coup d'œil » : le plus urgent sur un bloc clair, deux jauges rondes et, si on veut, quatre pastilles.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { IconGamepad, IconHome, IconShield, IconTwitch } from '../../components/icons'
import { useGaming } from '../../core/api'
import { agree, formatGb, formatUptime, levelFor, pct } from '../../core/format'
import type { Machine, Metrics, SecurityReport, TwitchOverview } from '../../core/types'
import { duration } from '../gaming/sessions'
import type { Attention } from './attention'
import { useBlock } from './blockContext'

/** Une jauge : le rond se remplit avec ce qui est utilisé. */
function Ring({ percent, value, label, href }: { percent: number; value: string; label: string; href: string }) {
  return (
    <a className="card ring-card" href={href}>
      <span className={`gauge-ring is-${levelFor(percent)}`} style={{ '--v': `${Math.max(1, Math.min(100, percent))}%` } as CSSProperties}><b>{value}</b></span>
      <span className="muted">{label}</span>
    </a>
  )
}

function Tile({ icon, value, label, href }: { icon: ReactNode; value: string; label: string; href: string }) {
  return (
    <a className="card glance-tile" href={href}>
      <span className="glance-tile-icon">{icon}</span>
      <span className="glance-tile-text"><b>{value}</b><span>{label}</span></span>
    </a>
  )
}

/** Prochain live prévu, sinon le dernier, sinon comment commencer */
function liveTile(twitch: TwitchOverview | null, now: Date): [string, string] {
  if (!twitch?.configured) return ['Twitch', 'à relier dans Studio']
  if (twitch.live) return ['En live', agree(twitch.live.viewerCount, `${twitch.live.viewerCount} spectateur(s)`)]
  const next = twitch.plans.filter((p) => new Date(p.start) >= now).sort((a, b) => a.start.localeCompare(b.start))[0]
  if (!next) return ['Aucun live', 'dans ton planning']
  return [new Date(next.start).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }), 'ton prochain live']
}

export function GlanceWidget({ machines, metrics, reports, todo, twitch, now }: {
  machines: Machine[]; metrics: Record<string, Metrics>; reports: SecurityReport[]; todo: Attention[]; twitch: TwitchOverview | null; now: Date
}) {
  const block = useBlock()
  const [all, setAll] = useState(false) // toute la liste de ce qui est à vérifier
  const games = useGaming().data
  const pc = machines.find((m) => !m.server) ?? machines[0]
  const m = pc && metrics[pc.id]
  const problems = todo.filter((t) => t.level !== 'ok')
  const first = problems[0]
  const total = m?.disks.reduce((sum, d) => sum + d.totalGb, 0) ?? 0
  const used = m?.disks.reduce((sum, d) => sum + d.usedGb, 0) ?? 0
  const memory = m ? pct(m.ramUsedGb, m.ramTotalGb) : 0
  const worst = reports.map((r) => r.detection.risk).sort((a, b) => b.score - a.score)[0]
  const [liveValue, liveLabel] = liveTile(twitch, now)
  return (
    <div className="glance" data-anchor="glance">
      {block.shows('urgent') && (
        <section className="glance-first">
          <span>{first ? 'À regarder en premier' : 'Rien d’urgent'}</span>
          {all && problems.length > 1 ? (
            <ul>{problems.map((t) => <li key={t.where + t.text}><a href={t.href}>{t.text}</a></li>)}</ul>
          ) : <b>{first ? first.text : 'Tout est en ordre, profite.'}</b>}
          {first && <div className="glance-acts">
            {!all && <a className="button" href={first.href}>Voir</a>}
            {problems.length > 1 && <button type="button" className="button" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Réduire' : agree(problems.length - 1, `Et ${problems.length - 1} autre(s)`)}</button>}
          </div>}
        </section>
      )}
      {block.shows('disk') && <Ring percent={pct(used, total)} value={m ? formatGb(Math.max(0, total - used)) : '…'} label="libres sur ton PC" href="#/care" />}
      {block.shows('memory') && <Ring percent={memory} value={m ? `${Math.round(memory)} %` : '…'} label="de mémoire utilisée" href="#/home" />}
      {block.shows('tiles') && (
        <div className="glance-tiles">
          <Tile icon={<IconShield />} value={!worst ? '…' : worst.level === 'low' ? 'Protégé' : worst.level === 'medium' ? 'À vérifier' : 'À risque'} label="sécurité de ton PC" href="#/security" />
          <Tile icon={<IconHome />} value={pc ? formatUptime(pc.uptimeSeconds) : '…'} label="depuis le démarrage" href="#/care" />
          <Tile icon={<IconGamepad />} value={games?.sessionStats ? duration(games.sessionStats.weekMinutes) : '…'} label="de jeu cette semaine" href="#/gaming" />
          <Tile icon={<IconTwitch />} value={liveValue} label={liveLabel} href="#/stream" />
        </div>
      )}
    </div>
  )
}
