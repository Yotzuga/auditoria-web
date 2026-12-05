// Completar los números que ya se pueden calcular.
// Cuando todas las minas del mapa están marcadas (x + X = total), cualquier casilla segura que siga sin revelar
// ("#", "–" blanco, "–" rojo) tiene su número determinado: cuántas minas marcadas la rodean.
import { stats } from './cells.js'

const SIN_REVELAR = new Set(['hash', 'dash', 'red'])

/** ¿Están marcadas todas las minas del mapa? */
export const minasCompletas = (map) => stats(map).total === map.mines

/**
 * Cambios que dejan cada "#" / "–" con su número: 1–8 → «número conocido» (sigue sin revelar), 0 → «–» blanco (cero deducido).
 * Devuelve [] si todavía faltan (o sobran) minas por marcar. Cada cambio: { r, c, cell }.
 */
export function completarNumeros(map) {
  if (!minasCompletas(map)) return ceroFijoRojos(map)
  const mina = (r, c) => {
    const t = map.cells[`${r},${c}`]?.t
    return t === 'x' || t === 'X'
  }
  const out = []
  for (const [k, cell] of Object.entries(map.cells)) {
    if (!SIN_REVELAR.has(cell.t)) continue
    const [r, c] = k.split(',').map(Number)
    let n = 0
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue
        const rr = r + dr
        const cc = c + dc
        if (rr < 0 || cc < 0 || rr >= map.rows || cc >= map.cols) continue
        if (mina(rr, cc)) n++
      }
    out.push({ r, c, cell: n === 0 ? { t: 'dash' } : { t: 'known', v: n } })
  }
  return out
}

// Casillas ya resueltas y seguras: ninguna puede ser mina.
const RESUELTA = new Set(['zero', 'num', 'known', 'hash', 'dash', 'red'])

/**
 * Aunque falten minas: un "–" rojo cuyos vecinos están TODOS resueltos y seguros no puede tener ningún número
 * (no hay mina que contar), así que es un cero fijo → "–" blanco.
 */
export function ceroFijoRojos(map) {
  const out = []
  for (const [k, cell] of Object.entries(map.cells)) {
    if (cell.t !== 'red') continue
    const [r, c] = k.split(',').map(Number)
    let libre = true
    for (let dr = -1; dr <= 1 && libre; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue
        const rr = r + dr
        const cc = c + dc
        if (rr < 0 || cc < 0 || rr >= map.rows || cc >= map.cols) continue
        if (!RESUELTA.has(map.cells[`${rr},${cc}`]?.t)) {
          libre = false
          break
        }
      }
    if (libre) out.push({ r, c, cell: { t: 'dash' } })
  }
  return out
}
