// Décor en caractères ASCII derrière une page de l'outil (baie serveur, cadenas…).
// Purement décoratif : caché aux lecteurs d'écran, très peu contrasté, et ignoré par la souris.
// Le caractère ● devient une petite LED qui clignote ; `speed` accélère le clignotement
// (on s'en sert pour faire "travailler" la baie quand le CPU monte).
import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { translated } from './wordsArt'

const LED = '●'

/** Délai pseudo-aléatoire mais stable d'un rendu à l'autre (pas de Math.random) */
const delay = (line: number, col: number) => ((line * 7 + col * 13) % 23) / 10

/** Espace laissé libre de chaque côté du dessin, et plus petite taille à laquelle il se lit encore */
const GAP = 28, SMALLEST = 0.55

/**
 * Pose le dessin dans la place libre entre la phrase et les réglages de la page, et le réduit s'il le faut.
 * Il ne passe jamais sous un texte ni sous un bouton ; il ne disparaît que si même sa petite taille ne tient pas.
 */
function place(pre: HTMLElement, head: Element) {
  const host = pre.parentElement!
  host.classList.add('is-placed')
  pre.style.fontSize = ''
  const natural = pre.offsetWidth
  if (!natural) return // décors coupés, ou téléphone
  const zoom = pre.getBoundingClientRect().width / natural // texte « grand »
  const box = head.getBoundingClientRect(), pad = parseFloat(getComputedStyle(head).paddingRight) * zoom
  const range = document.createRange()
  const edges = (query: string) => [...head.querySelectorAll(query)].flatMap((el) => {
    range.selectNodeContents(el)
    return [...range.getClientRects()].filter((r) => r.width > 0)
  })
  const left = Math.max(box.left, ...edges('h1, .page-intro').map((r) => r.right)) + GAP * zoom
  const tools = [...head.querySelectorAll('.page-tools > *')].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0)
  const wall = box.right - pad
  const fits = (right: number) => Math.min(1, (right - left) / zoom / natural)

  let right = Math.min(wall, ...tools.map((r) => r.left - GAP * zoom)), scale = fits(right), under = false
  if (scale < SMALLEST) { // pas la place à côté des réglages : en petit, juste dessous
    under = true
    right = wall
    scale = Math.min(0.7, fits(wall))
  }
  const top = under ? Math.max(box.top, ...tools.map((r) => r.bottom)) + 12 * zoom : 0
  const room = !under || box.bottom - top > 70 * zoom
  host.style.visibility = scale < SMALLEST || !room ? 'hidden' : ''
  pre.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(pre).fontSize) * Math.max(scale, SMALLEST) * 100) / 100}px`
  const around = (host.offsetParent ?? head).getBoundingClientRect()
  host.style.right = `${(around.right - right) / zoom}px`
  host.style.top = under ? `${(top - around.top) / zoom}px` : ''
  host.style.height = under ? `${(box.bottom - top) / zoom}px` : ''
  pre.style.paddingTop = under ? '0' : ''
}

function usePlace() {
  const pre = useRef<HTMLPreElement>(null)
  useLayoutEffect(() => {
    const el = pre.current
    const head = el?.parentElement?.parentElement?.querySelector('.page-head')
    if (!el || !head) return
    const update = () => place(el, head)
    update()
    void document.fonts.ready.then(update)
    const seen = new ResizeObserver(update)
    seen.observe(head)
    seen.observe(el)
    for (const child of head.children) seen.observe(child)
    return () => seen.disconnect()
  }, [])
  return pre
}

export function AsciiBackdrop({ art, speed = 1, className = '' }: { art: string[]; speed?: number; className?: string }) {
  const pre = usePlace()
  return (
    <div className={`ascii-backdrop ${className}`} aria-hidden style={{ '--led-speed': `${(1.6 / Math.max(0.2, speed)).toFixed(2)}s` } as CSSProperties}>
      <pre ref={pre}>
        {art.map((line, li) => {
          const parts = translated(line).split(LED)
          return (
            <span key={li}>
              {parts.map((p, pi) => (
                <span key={pi}>
                  {p}
                  {pi < parts.length - 1 && <i className="led" style={{ animationDelay: `${delay(li, pi)}s` }}>{LED}</i>}
                </span>
              ))}
              {'\n'}
            </span>
          )
        })}
      </pre>
    </div>
  )
}
