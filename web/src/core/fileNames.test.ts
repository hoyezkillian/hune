import { expect, it } from 'vitest'

// Windows confond « Popups.tsx » et « popups.ts » dans un import : le .exe ne se construit alors plus là-bas.
it('deux fichiers ne diffèrent jamais seulement par une majuscule', () => {
  const names = Object.keys(import.meta.glob('../**/*.{ts,tsx}')).map((f) => f.replace(/\.tsx?$/, ''))
  const seen = new Map<string, string>()
  for (const n of names) {
    const other = seen.get(n.toLowerCase())
    expect(other === undefined || other === n, `${n} et ${other}`).toBe(true)
    seen.set(n.toLowerCase(), n)
  }
})
