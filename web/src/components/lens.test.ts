import { describe, expect, it } from 'vitest'
import { bend, lensPixels } from './lens'

describe('le bord bombé du verre', () => {
  it('laisse le milieu tranquille et décale les bords vers l’intérieur', () => {
    expect(bend(200, 30, 400, 60, 26, 16)).toEqual([0, 0])
    expect(bend(200, 0.5, 400, 60, 26, 16)[1]).toBeGreaterThan(0.6)
    expect(bend(200, 59.5, 400, 60, 26, 16)[1]).toBeLessThan(-0.6)
    expect(bend(0.5, 30, 400, 60, 26, 16)[0]).toBeGreaterThan(0.6)
    const [x, y] = bend(8, 8, 400, 60, 26, 16)
    expect(x).toBeGreaterThan(0)
    expect(y).toBeGreaterThan(0)
  })

  it('donne une image à la bonne taille, immobile au milieu', () => {
    const px = lensPixels(80, 40, 20, 10)
    expect(px).toHaveLength(80 * 40 * 4)
    expect([...px.slice((20 * 80 + 40) * 4, (20 * 80 + 40) * 4 + 4)]).toEqual([128, 128, 128, 255])
  })
})
