import { describe, expect, it } from 'vitest'
import { moveBeside, moveTo, nearest } from './sceneOrder'

const names = ['Début', 'Jeu', 'Pause', 'Fin']

describe('ordre des scènes', () => {
  it('déplace une scène sans en perdre', () => {
    expect(moveTo(names, 'Pause', 0)).toEqual(['Pause', 'Début', 'Jeu', 'Fin'])
    expect(moveTo(names, 'Début', 2)).toEqual(['Jeu', 'Pause', 'Début', 'Fin'])
    expect(moveTo(names, 'Jeu', 99)).toEqual(['Début', 'Pause', 'Fin', 'Jeu'])
    expect(moveTo(names, 'Jeu', -1)[0]).toBe('Jeu')
    expect(moveTo(names, 'Inconnue', 0)).toEqual(names)
  })
  it('met une scène avant ou après une autre', () => {
    expect(moveBeside(names, 'Fin', 'Jeu', false)).toEqual(['Début', 'Fin', 'Jeu', 'Pause'])
    expect(moveBeside(names, 'Début', 'Pause', true)).toEqual(['Jeu', 'Pause', 'Début', 'Fin'])
    expect(moveBeside(names, 'Jeu', 'Jeu', true)).toEqual(names)
  })
  it('trouve la case sous le pointeur, sur plusieurs lignes', () => {
    const boxes = [{ x: 80, y: 60 }, { x: 240, y: 60 }, { x: 80, y: 200 }]
    expect(nearest(boxes, 230, 90)).toBe(1)
    expect(nearest(boxes, 300, 210)).toBe(1)
    expect(nearest(boxes, 100, 400)).toBe(2)
  })
})
