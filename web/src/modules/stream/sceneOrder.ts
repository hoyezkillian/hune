// L'ordre des scènes : calculs purs, sans page.

/** Met une scène à une place donnée (0 = la première). */
export function moveTo(names: string[], name: string, index: number): string[] {
  const rest = names.filter((n) => n !== name)
  if (rest.length === names.length) return names
  const at = Math.max(0, Math.min(rest.length, index))
  return [...rest.slice(0, at), name, ...rest.slice(at)]
}

/** Met une scène juste avant ou juste après une autre. */
export function moveBeside(names: string[], name: string, near: string, after: boolean): string[] {
  const rest = names.filter((n) => n !== name)
  const at = rest.indexOf(near)
  return at < 0 ? names : moveTo(names, name, at + (after ? 1 : 0))
}

/** La case la plus proche du pointeur : toutes les cases ont la même taille. */
export function nearest(boxes: { x: number; y: number }[], x: number, y: number): number {
  let best = 0
  boxes.forEach((b, i) => {
    if (Math.hypot(b.x - x, b.y - y) < Math.hypot(boxes[best].x - x, boxes[best].y - y)) best = i
  })
  return best
}
