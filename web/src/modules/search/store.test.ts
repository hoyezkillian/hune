// Version du Microsoft Store : Hune n'y propose rien qui demande les droits administrateur.
import { homeOverview } from '../../core/mock'
import { gamingOverview } from '../../core/mockGaming'
import { liveOverview } from '../../core/mockLive'
import { modeChoices, modesOverview } from '../../core/mockModes'
import { demoObs } from '../../core/mockObs'
import { demoPanel } from '../../core/mockPanel'
import { demoTidy } from '../../core/mockTidy'
import { twitchOverview } from '../../core/mockTwitch'
import type { AskContext } from './asks'
import { afterEach, describe, expect, it, vi } from 'vitest'

const ctx = {
  modes: modesOverview, choices: modeChoices, obs: demoObs.state, live: liveOverview, backups: homeOverview.backups, games: gamingOverview.library, now: demoPanel.now,
  panel: true, tidy: demoTidy.state, twitch: twitchOverview, goals: gamingOverview.goals, today: new Date(2026, 11, 26, 10, 0),
} as unknown as AskContext

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

async function inStore() {
  vi.resetModules()
  vi.stubGlobal('window', { ...globalThis.window, __HUNE__: { store: true } })
  return { ...(await import('./commands')), ...(await import('../settings/sections')), ...(await import('./asks')) }
}

describe('version du Microsoft Store', () => {
  it('cache le mode administrateur et la vidéo par lien, et montre la carte des différences', async () => {
    const { staticCommands } = await inStore()
    const ids = staticCommands.map((c) => c.id)
    expect(ids).not.toContain('admin')
    expect(ids).not.toContain('video-link')
    expect(ids).toContain('edition')
  })

  it('chaque recherche vers Réglages trouve sa section', async () => {
    const { staticCommands, sections } = await inStore()
    const opens: string[] = sections.flatMap((s) => [...s.opens])
    for (const c of staticCommands.filter((c) => c.route === 'settings' && c.anchors)) expect(c.anchors!.some((a) => opens.includes(a)), c.id).toBe(true)
  })

  it.each(['bloque l’adresse 185.220.101.4', 'réactive le pare-feu', 'relance Hune en administrateur', 'installe la mise à jour de Hune'])('« %s » : une explication, jamais une action', async (phrase) => {
    const { understand } = await inStore()
    const answer = understand(phrase, ctx)
    expect(answer.asks).toEqual([])
    expect(answer.note).toMatch(/version complète|Microsoft Store/)
  })
})
