// Titre et catégorie de la chaîne Twitch, changés avant ou pendant le live.
import { useState } from 'react'
import { useAction } from '../../components/useAction'
import { send } from '../../core/api'
import type { LiveOverview, TwitchCategory } from '../../core/types'
import { useGuess } from './useGuess'

export type Channel = ReturnType<typeof useChannel>

export function useChannel(live: LiveOverview, onChange: () => void) {
  const { title: known, game, connected } = live.twitch
  const [typed, setTyped] = useState<string | null>(null) // null : pas touché, on montre celui de Twitch
  // Juste enregistré : il reste affiché jusqu'à ce que Hune ait relu la chaîne.
  const [sent, setSent] = useState<{ title: string; before: string } | null>(null)
  const [category, setCategory] = useState<TwitchCategory | null>(null)
  const [query, setQuery] = useState('')
  const action = useAction()

  const now = sent && sent.before === known ? sent.title : known
  const title = typed ?? now
  const newTitle = title.trim() !== '' && title.trim() !== now.trim() ? title.trim() : ''
  const changed = connected && title.trim() !== '' && (newTitle !== '' || category !== null)
  // Un nouveau titre qui parle d'un autre jeu : la catégorie est proposée, jamais changée toute seule ici.
  const guess = useGuess(connected && !category && !query && newTitle ? { text: title, from: 'title' } : null)

  function save() {
    void action.run(async () => {
      await send('POST', '/api/live/channel', { title: newTitle, gameId: category?.id ?? '' })
      if (newTitle) setSent({ title: newTitle, before: known })
      setTyped(null)
      setCategory(null)
      setQuery('')
      setTimeout(onChange, 1500) // le temps que Hune relise la chaîne sur Twitch
    }, category ? `Enregistré sur Twitch : ${title.trim()} · ${category.name}.` : 'Titre enregistré sur Twitch.')
  }

  return { title, setTitle: setTyped, newTitle, category, setCategory, query, setQuery, guess: guess && guess.name !== game ? guess : null, changed, save, busy: action.busy, msg: action.msg }
}
