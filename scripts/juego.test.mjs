// Pruebas del Modo script (lo puro): identidad del mapa, casillas del juego → tablero, resumen de aprobación y rechazo.
import assert from 'node:assert/strict'
import { recompensaDeJuego, celdaDeJuego, celdasDeDisparo, cambiosParaRechazar, elegirScript, esDinamita, estadoMapa, filasSinDisparar, mismoMapa, resumenJuego } from '../src/lib/juego.js'

// un latido por mapa: cada Auditoría toma el de su mapa aunque el otro navegador haya latido después
{
  const mp28 = { rows: 20, cols: 22, mines: 79, name: 'Mp28' }
  const de27 = { conectado: true, mapa: { filas: 20, cols: 21, minas: 75, creado: 'a', nombre: 'Mp27' } }
  const de28 = { conectado: true, mapa: { filas: 20, cols: 22, minas: 79, creado: 'b', nombre: 'Mp28' } }
  const nuevo = { conectado: true, mapa: { filas: 20, cols: 22, minas: 79, creado: 'c' } }
  assert.equal(elegirScript([de27, de28], mp28), de28)                 // el más reciente es Mp27, pero se toma el de Mp28
  assert.equal(elegirScript([de27, nuevo], mp28), nuevo)               // mismo tamaño sin vincular: para ofrecer «Vincular»
  assert.equal(elegirScript([de27], mp28), de27)                       // solo hay otro: se muestra «mapa distinto»
  assert.equal(elegirScript([{ ...de28, conectado: false }, de27], mp28), de27)
  assert.equal(elegirScript([], mp28), null)
}

const map = { rows: 22, cols: 20, mines: 78, name: 'Mp64' }

// --- ¿es el mismo mapa? ---
// El nombre lo pone Auditoría al «vincular»; sin vínculo no se dibuja nada aunque el tamaño y las minas coincidan.
assert.equal(estadoMapa({ filas: 22, cols: 20, minas: 78 }, map), 'sin-vincular')
assert.equal(mismoMapa({ filas: 22, cols: 20, minas: 78 }, map), false)
assert.equal(estadoMapa({ filas: 22, cols: 20, minas: 78, nombre: 'mp64' }, map), 'ok') // sin importar mayúsculas
assert.equal(mismoMapa({ filas: 22, cols: 20, minas: 78, nombre: 'Mp64' }, map), true)
assert.equal(estadoMapa({ filas: 22, cols: 20, minas: 78, nombre: 'Mp65' }, map), 'distinto') // vinculado a otro mapa
assert.equal(estadoMapa({ filas: 22, cols: 20, minas: 79 }, map), 'distinto') // el caso de las capturas: 79 vs 75 minas
assert.equal(estadoMapa({ filas: 22, cols: 20, minas: 79, nombre: 'Mp64' }, map), 'distinto') // aunque el nombre coincida, el tamaño manda
assert.equal(estadoMapa({ filas: 20, cols: 22, minas: 78 }, map), 'distinto') // filas y columnas no son intercambiables
assert.equal(estadoMapa(null, map), 'ninguno')
assert.equal(mismoMapa(null, map), false)

// --- casillas del juego → tablero: solo lo disparado, minas lisas (sin recompensa) ---
// dinamita o pico de exploración (los pendientes viejos sin «pico» eran dinamitas)
assert.equal(esDinamita({ pico: 5 }), true)
assert.equal(esDinamita({}), true)
assert.equal(esDinamita({ pico: 0 }), false)
assert.equal(esDinamita({ pico: 4 }), false)
assert.deepEqual(celdasDeDisparo({ pico: 2, celdas: [{ fila: 4, col: 8, v: 2, mina: false }] }), [{ r: 3, c: 7, cell: { t: 'num', v: 2 } }])

assert.deepEqual(celdaDeJuego({ v: 0, mina: false }), { t: 'zero' })
assert.deepEqual(celdaDeJuego({ v: 3, mina: false }), { t: 'num', v: 3 })
// la recompensa de cada mina viene del juego (solo «sp» da SP; el polvo son «esencias»); lo desconocido queda sin recompensa
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'plinko' }), { t: 'X', reward: 'plinko' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'mines' }), { t: 'X', reward: 'mines' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'gacha' }), { t: 'X', reward: 'gachas' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'card' }), { t: 'X', reward: 'cartas' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'cardA' }), { t: 'X', reward: 'cartas' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'sp' }), { t: 'X', reward: 'sp' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'polvo' }), { t: 'X', reward: 'esencias' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true, premio: 'algo-nuevo' }), { t: 'X' })
assert.deepEqual(celdaDeJuego({ v: 9, mina: true }), { t: 'X' })
assert.equal(recompensaDeJuego(''), null)
const disparo = (id, fila, col, celdas, SP = 80) => ({ id, fila, col, SP, celdas })
const d1 = disparo('a', 7, 5, [{ fila: 6, col: 4, v: 9, mina: true, premio: 'sp' }, { fila: 6, col: 5, v: 3, mina: false }, { fila: 7, col: 5, v: 0, mina: false }])
assert.deepEqual(celdasDeDisparo(d1), [
  { r: 5, c: 3, cell: { t: 'X', reward: 'sp' } }, // fila/col del motor (desde 1) → r/c del tablero (desde 0)
  { r: 5, c: 4, cell: { t: 'num', v: 3 } },
  { r: 6, c: 4, cell: { t: 'zero' } },
])

// --- resumen de la jugada: lo que disparas manda ---
const plan = [{ fila: 7, col: 5 }, { fila: 9, col: 15 }, { fila: 3, col: 9 }, { fila: 11, col: 2 }]
const reg = { sp: {}, skip: {}, results: {} }
const d2 = disparo('b', 16, 8, [{ fila: 16, col: 8, v: 1, mina: false }]) // fuera del plan
assert.deepEqual(resumenJuego(plan, reg, [d1, d2]), { total: 2, ejecutados: 1, extra: 1, sinDisparar: 3 })
assert.deepEqual(filasSinDisparar(plan, reg, [d1, d2]).map((w) => `${w.fila},${w.col}`), ['9,15', '3,9', '11,2'])
// no se marcan «No disparado» las filas con SP escrito a mano, ya descartadas ni ya guardadas
const reg2 = { sp: { 'p3,9': '90' }, skip: { 'p11,2': true }, results: { 'p9,15': { guardado: true } } }
assert.deepEqual(filasSinDisparar(plan, reg2, [d1]), [])
assert.deepEqual(resumenJuego(plan, reg2, [d1]).sinDisparar, 0)
// sin disparos del juego no hay nada que cerrar... salvo las filas del plan sin tocar
assert.equal(filasSinDisparar(plan, reg, []).length, 4)

// --- rechazar: el tablero vuelve a como estaba, deshaciendo primero el último disparo ---
const antes = { a: [{ r: 5, c: 3, cell: null }, { r: 5, c: 4, cell: { t: 'red' } }], b: [{ r: 15, c: 7, cell: { t: 'hash' } }] }
assert.deepEqual(cambiosParaRechazar([d1, d2], antes), [
  { r: 15, c: 7, cell: { t: 'hash' } },
  { r: 5, c: 3, cell: null },
  { r: 5, c: 4, cell: { t: 'red' } },
])
assert.deepEqual(cambiosParaRechazar([d1], {}), []) // sin registro previo no se inventa nada

// --- el plan calculado sobrevive a recargar la pestaña (se guarda por mapa; los 6 más recientes) ---
const almacen = new Map()
globalThis.localStorage = { getItem: (k) => (almacen.has(k) ? almacen.get(k) : null), setItem: (k, v) => almacen.set(k, String(v)), removeItem: (k) => almacen.delete(k) }
const { savePlan, loadPlan, planFirma } = await import('../src/lib/modelo.js')
const F = planFirma({ name: 'Mp64', rows: 23, cols: 20, mines: 75 })
assert.equal(loadPlan('m1', F), null)
savePlan('m1', { plan: [{ fila: 3, col: 11 }], analizado: 'T' }, 'clave-a', F)
assert.deepEqual(loadPlan('m1', F), { d: { plan: [{ fila: 3, col: 11 }], analizado: 'T' }, key: 'clave-a' })
assert.equal(loadPlan('m2', F), null) // cada mapa tiene el suyo
// un mapa nuevo que reutiliza el id (mismo id 66, otro tamaño o minas) NO hereda el plan del borrado
assert.equal(loadPlan('m1', planFirma({ name: 'Mp64', rows: 21, cols: 20, mines: 80 })), null)
for (let i = 2; i <= 8; i++) savePlan(`m${i}`, { plan: [] }, `k${i}`, F)
assert.equal(loadPlan('m1', F), null) // solo se guardan los más recientes
assert.ok(loadPlan('m8', F))
almacen.set('auditoria.modelo.plan', '{no es json')
assert.equal(loadPlan('m8', F), null) // un valor roto no rompe nada

console.log('juego.test.mjs OK')
