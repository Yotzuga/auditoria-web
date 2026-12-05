import assert from 'node:assert/strict'
import { parse } from '../src/lib/codec.js'
import { completarNumeros, minasCompletas } from '../src/lib/completar.js'

const mapa = (tablero, minas) => {
  const filas = tablero.length
  const cols = tablero[0].split(' ').length
  return parse(
    JSON.stringify({
      version: 1, actual: '1',
      mapas: { 1: { nombre: 't', cols, filas, minas, creado: '2026-10-18T00:00:00-05:00', editado: '2026-10-18T00:00:00-05:00', tablero } },
    }),
  ).maps[0]
}
const res = (m) => completarNumeros(m).map((x) => `${x.r},${x.c}=${x.cell.t === 'dash' ? 0 : x.cell.v}`).sort()

// faltan minas: no se completa nada
assert.equal(minasCompletas(mapa(['x w', 'w w'], 2)), false)
assert.deepEqual(res(mapa(['x w', 'w w'], 2)), [])
// ...pero un "–" rojo con todos sus vecinos resueltos y seguros es un cero fijo (aunque falten minas)
assert.deepEqual(res(mapa(['0 0 0', '0 e 0', '0 0 0', 'x . .'], 3)), ['1,1=0'])
// con un vecino sin explorar, una posible mina o una mina: no es cero fijo
assert.deepEqual(res(mapa(['0 0 .', '0 e 0', '0 0 0'], 3)), [])
assert.deepEqual(res(mapa(['0 0 r', '0 e 0', '0 0 0'], 3)), [])
assert.deepEqual(res(mapa(['0 0 x', '0 e 0', '0 0 0'], 3)), [])
// un "#" así es una anomalía (la regla ANOM# lo marca): no se toca
assert.deepEqual(res(mapa(['0 0 0', '0 w 0', '0 0 0', 'x . .'], 3)), [])
// todas las minas marcadas: cada # / – recibe el número de minas que lo rodean
assert.deepEqual(res(mapa(['x w', 'q e'], 1)), ['0,1=1', '1,0=1', '1,1=1'])
// minas reveladas (X) también cuentan; las esquinas y los bordes no se salen del tablero
assert.deepEqual(res(mapa(['X w w w', 'w w w w'], 1)), ['0,1=1', '0,2=0', '0,3=0', '1,0=1', '1,1=1', '1,2=0', '1,3=0'])
// los números reveladas / conocidos / posibles minas no se tocan
assert.deepEqual(res(mapa(['x 1 k1 r', 'w . 0 w'], 1)), ['1,0=1', '1,3=0'])
// sobran minas: tampoco
assert.deepEqual(res(mapa(['x x w'], 1)), [])
console.log('OK completar')
