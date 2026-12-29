// Glisser une scène pour la ranger : une copie suit le pointeur et les autres s'écartent en direct.
// Même principe que le menu (components/useMenuDrag.ts), en grille. Les calculs sont dans sceneOrder.ts.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { moveTo, nearest } from './sceneOrder'

const START_PX = 6 // en dessous, c'est un clic : il montre la scène
const EDGE_PX = 70 // près du bord de l'écran, la page défile toute seule

export function useSceneDrag(names: string[], commit: (names: string[]) => void) {
  const listRef = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<{ name: string; live: string[] } | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  useEffect(() => () => stopRef.current?.(), []) // page quittée au milieu d'un geste

  const startDrag = (e: ReactPointerEvent<HTMLElement>, name: string) => {
    const tile = e.currentTarget
    const target = e.target as HTMLElement
    if (e.button !== 0 || !e.isPrimary || stopRef.current || names.length < 2) return
    const control = target.closest('button')
    if (control && !control.matches('.scene-shot, .scene-grip')) return
    // Au doigt, seule la poignée attrape la scène : ailleurs, on fait défiler la page.
    if (e.pointerType === 'touch' && !target.closest('.scene-grip')) return
    const { pointerId, clientX: startX, clientY: startY } = e
    const rect = tile.getBoundingClientRect()
    let x = startX
    let y = startY
    let live = names
    let ghost: HTMLElement | null = null
    let frame = 0

    const follow = () => {
      if (!ghost) return
      const zoom = Number(ghost.style.zoom) || 1
      ghost.style.transform = `translate(${(rect.left + x - startX) / zoom}px, ${(rect.top + y - startY) / zoom}px)`
      const boxes = [...listRef.current!.querySelectorAll('.scene-tile')].map((t) => {
        const b = t.getBoundingClientRect()
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
      })
      const next = moveTo(live, name, nearest(boxes, x, y))
      if (next.join('\n') === live.join('\n')) return
      live = next
      setDrag({ name, live })
    }
    const scroll = () => {
      const over = y > innerHeight - EDGE_PX ? y - innerHeight + EDGE_PX : y < EDGE_PX ? y - EDGE_PX : 0
      if (over) {
        window.scrollBy(0, over / 5)
        follow()
      }
      frame = requestAnimationFrame(scroll)
    }
    const begin = () => {
      ghost = tile.cloneNode(true) as HTMLElement
      ghost.classList.add('scene-ghost')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.inert = true
      ghost.style.width = `${tile.offsetWidth}px`
      ghost.style.zoom = String(tile.offsetWidth ? rect.width / tile.offsetWidth : 1)
      document.body.append(ghost)
      document.documentElement.classList.add('is-dragging-widget')
      setDrag({ name, live })
      frame = requestAnimationFrame(scroll)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      x = ev.clientX
      y = ev.clientY
      if (!ghost && Math.hypot(x - startX, y - startY) < START_PX) return
      if (!ghost) begin()
      follow()
    }
    const stop = () => {
      stopRef.current = null
      cancelAnimationFrame(frame)
      ghost?.remove()
      document.documentElement.classList.remove('is-dragging-widget')
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', onKey, true)
    }
    const end = (save: boolean, held = false) => { // held : le bouton est encore appuyé (Échap)
      const moved = ghost !== null
      stop()
      if (!moved) return
      // Le navigateur envoie un clic en relâchant : il ne doit pas montrer la scène aux spectateurs.
      const swallow = (ev: Event) => { ev.preventDefault(); ev.stopPropagation() }
      window.addEventListener('click', swallow, { capture: true, once: true })
      const free = () => setTimeout(() => window.removeEventListener('click', swallow, true), 0)
      if (held) window.addEventListener('pointerup', free, { capture: true, once: true })
      else free()
      if (save && live.join('\n') !== names.join('\n')) commit(live)
      setDrag(null)
    }
    const up = (ev: PointerEvent) => { if (ev.pointerId === pointerId) end(true) }
    const cancel = (ev: PointerEvent) => { if (ev.pointerId === pointerId) end(false) }
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') end(false, true) }
    stopRef.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', onKey, true)
  }

  return { listRef, drag, startDrag }
}
