// Le bord bombé de la barre du haut, en « verre liquide » : ce qui défile dessous se déforme.
// Seuls Chrome, Edge et leurs cousins savent déformer ce qui est derrière un élément ; ailleurs, la
// barre garde le flou de glass.css.
import { useEffect, useState } from 'react'
import { usePrefs } from '../core/prefs'
import { lensPixels } from './lens'

const canBend = () => /Chrome\//.test(navigator.userAgent)

interface Lens { w: number; h: number; map: string }

function draw(w: number, h: number, radius: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const pen = canvas.getContext('2d')
  if (!pen) return ''
  pen.putImageData(new ImageData(lensPixels(w, h, radius, 18), w, h), 0, 0)
  return canvas.toDataURL()
}

export function GlassLens() {
  const { glass } = usePrefs()
  const [lens, setLens] = useState<Lens | null>(null)

  useEffect(() => {
    const bar = document.querySelector('.topbar')
    if (!glass || !bar || !canBend()) return
    let wait = 0
    const measure = () => {
      const { width, height } = bar.getBoundingClientRect()
      const w = Math.round(width), h = Math.round(height)
      if (w < 1 || h < 1) return
      const map = draw(w, h, parseFloat(getComputedStyle(bar, '::after').borderRadius) || 0)
      if (map) setLens({ w, h, map })
    }
    // Pendant qu'on redimensionne la fenêtre, une seule image à la fin.
    const watch = new ResizeObserver(() => { clearTimeout(wait); wait = window.setTimeout(measure, 120) })
    watch.observe(bar)
    return () => { clearTimeout(wait); watch.disconnect(); setLens(null) }
  }, [glass])

  useEffect(() => {
    if (!lens) return
    document.documentElement.dataset.lens = 'on'
    return () => { delete document.documentElement.dataset.lens }
  }, [lens])

  if (!lens) return null
  return (
    <svg width="0" height="0" aria-hidden style={{ position: 'absolute' }}>
      <filter id="hune-lens" x="0" y="0" width={lens.w} height={lens.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage href={lens.map} x="0" y="0" width={lens.w} height={lens.h} preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="56" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}
