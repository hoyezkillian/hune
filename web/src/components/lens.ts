// La forme de la goutte : de combien l'image se décale en chaque point d'un panneau arrondi.

/**
 * Décalage (de -1 à 1) au point x, y : rien au milieu, puis de plus en plus fort dans la bande du
 * bord, toujours vers l'intérieur. C'est ce que fait le bord bombé d'un vrai verre.
 */
export function bend(x: number, y: number, w: number, h: number, radius: number, band: number): [number, number] {
  const r = Math.min(radius, w / 2, h / 2)
  const px = x - w / 2, py = y - h / 2
  const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r)
  const corner = qx > 0 && qy > 0
  const out = corner ? Math.hypot(qx, qy) : Math.max(qx, qy)
  const depth = r - out // distance au bord
  if (depth >= band) return [0, 0]
  const t = 1 - Math.max(0, depth) / band
  const force = 1 - Math.sqrt(1 - t * t)
  const [nx, ny] = corner ? [qx / out, qy / out] : qx > qy ? [1, 0] : [0, 1]
  return [-Math.sign(px) * nx * force || 0, -Math.sign(py) * ny * force || 0]
}

/** La même chose en couleurs, comme l'attend feDisplacementMap : rouge = x, vert = y, 128 = immobile. */
export function lensPixels(w: number, h: number, radius: number, band: number): Uint8ClampedArray<ArrayBuffer> {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const [dx, dy] = bend(x + 0.5, y + 0.5, w, h, radius, band)
      data[i] = 128 + dx * 127
      data[i + 1] = 128 + dy * 127
      data[i + 2] = 128
      data[i + 3] = 255
    }
  }
  return data
}
