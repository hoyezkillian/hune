// Les champs « titre » et « catégorie » du Mode Live, les mêmes avant et pendant le live.
import { HowTo } from '../../components/Help'
import { useAction } from '../../components/useAction'
import { isLive, send } from '../../core/api'
import { twitchRedirect } from './twitchRedirect'
import { useCategories } from './useCategories'
import type { Channel } from './useChannel'

export function ChannelFields({ channel, current }: { channel: Channel; current: string }) {
  const { category, setCategory, query, setQuery, guess } = channel
  const found = useCategories(category ? '' : query) ?? []
  return (
    <>
      <label>Titre du live<input className="input" value={channel.title} maxLength={140} onChange={(e) => channel.setTitle(e.target.value)} /></label>
      <label>Catégorie
        <input className="input" value={category ? category.name : query} onChange={(e) => { setCategory(null); setQuery(e.target.value) }} placeholder={current ? `${current} (actuelle) : tape pour changer` : 'Chercher un jeu…'} />
      </label>
      {guess && <p className="muted small">D’après ton titre : <button type="button" className="button button-sm" onClick={() => setCategory(guess)}>Mettre {guess.name}</button></p>}
      {!category && query.trim().length >= 2 && found.length > 0 && (
        <ul className="cat-list">
          {found.map((c) => (
            <li key={c.id}><button type="button" className="rowbtn" onClick={() => setCategory(c)}>{c.boxArtUrl && <img src={c.boxArtUrl} alt="" referrerPolicy="no-referrer" />}{c.name}</button></li>
          ))}
        </ul>
      )}
    </>
  )
}

/** submit : la touche Entrée enregistre aussi (pendant le live, où elle ne peut pas le lancer) */
export function SaveChannel({ channel, title, submit }: { channel: Channel; title?: string; submit?: boolean }) {
  return (
    <button type={submit ? 'submit' : 'button'} className="button live-save" disabled={channel.busy || !isLive || !channel.changed} onClick={submit ? undefined : channel.save} title={title}>
      {channel.busy ? 'Enregistrement…' : 'Enregistrer'}
    </button>
  )
}

export function SavedChannel({ channel: { msg } }: { channel: Channel }) {
  return msg && <p className={`small ${msg.ok ? 'muted' : 'accent-text-warn'}`} role="status">{msg.text}</p>
}

export function ConnectTwitch() {
  const login = useAction()
  const connect = () => login.run(async () => {
    const r = await send<{ url: string }>('POST', '/api/twitch/auth/start')
    location.href = r.url
  })
  return (
    <div className="live-connect">
      <p className="small">Connecte ton compte : tu changeras le titre et le jeu d’ici, sans ouvrir Twitch.</p>
      <button type="button" className="button button-primary button-sm" disabled={login.busy || !isLive} onClick={connect}>Se connecter avec Twitch</button>
      {login.msg && !login.msg.ok && <p className="accent-text-warn small">{login.msg.text}</p>}
      <HowTo title="« localhost a refusé la connexion » ?">
        <p>Il manque une adresse dans ton application Twitch. Ouvre-la sur <a href="https://dev.twitch.tv/console/apps" target="_blank" rel="noopener noreferrer">dev.twitch.tv</a>, clique sur <b>Gérer</b>, ajoute cette URL de redirection et enregistre.</p>
        <div className="row-buttons">
          <code className="mono small copyable">{twitchRedirect()}</code>
          <button type="button" className="button button-sm" onClick={() => navigator.clipboard?.writeText(twitchRedirect())}>Copier</button>
        </div>
      </HowTo>
    </div>
  )
}
