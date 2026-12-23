// Modo script: lo que el script del navegador deja en el motor (buzón de disparos de dinamita) → tablero y plan.
// Todo aquí es puro (sin React) para poder probarlo. Coordenadas del motor: fila/col desde 1, igual que el plan.

const ANTES_KEY = 'auditoria.juego.antes'

const leer = (k) => {
  try {
    return localStorage.getItem(k) || ''
  } catch {
    return ''
  }
}
const escribir = (k, v) => {
  try {
    if (v) localStorage.setItem(k, v)
    else localStorage.removeItem(k)
  } catch {
    /* sin almacenamiento: vale solo para esta sesión */
  }
}

const norm = (t) => String(t ?? '').trim().toLowerCase()

/**
 * ¿Qué relación hay entre el mapa que tiene abierto el juego y el de Auditoría?
 * `ident` = {filas, cols, minas, creado, nombre?}: el motor pone `nombre` cuando Auditoría ya vinculó ese mapa del juego.
 *   'ok'           mismo tamaño y minas, y vinculado a este mapa (por su nombre Mp##)
 *   'sin-vincular' mismo tamaño y minas, pero todavía nadie dijo «este mapa del juego es Mp64»
 *   'distinto'     otro tamaño u otras minas, o está vinculado a otro mapa
 *   'ninguno'      el script aún no leyó ningún mapa
 */
export const estadoMapa = (ident, map) => {
  if (!ident) return 'ninguno'
  if (ident.filas !== map.rows || ident.cols !== map.cols || ident.minas !== map.mines) return 'distinto'
  if (!ident.nombre) return 'sin-vincular'
  return norm(ident.nombre) === norm(map.name) ? 'ok' : 'distinto'
}

/** Solo los disparos de un mapa vinculado se dibujan. */
export const mismoMapa = (ident, map) => estadoMapa(ident, map) === 'ok'

/**
 * El motor recuerda un latido por mapa del juego (por si la escucha corre en dos navegadores). De esa lista se toma el que
 * corresponde al mapa abierto: primero uno conectado y vinculado a este mapa, luego uno conectado del mismo tamaño sin vincular,
 * luego el conectado más reciente; si ninguno está conectado, el más reciente. `scripts` viene del más reciente al más viejo.
 */
export function elegirScript(scripts, map) {
  const lista = (scripts || []).filter(Boolean)
  const vivos = lista.filter((s) => s.conectado)
  return (
    vivos.find((s) => estadoMapa(s.mapa, map) === 'ok') ||
    vivos.find((s) => estadoMapa(s.mapa, map) === 'sin-vincular') ||
    vivos[0] ||
    lista[0] ||
    null
  )
}

/**
 * Lo que el juego llama «rewardKind» de una mina → la recompensa de Auditoría (la de la ventana Recompensas).
 * SP y polvo (esencias) son recompensas distintas: solo «sp» da SP. Un tipo desconocido no se inventa: la mina queda sin recompensa
 * (la eliges tú con el selector, como siempre).
 */
const RECOMPENSA = { plinko: 'plinko', mines: 'mines', gacha: 'gachas', polvo: 'esencias', sp: 'sp' }
export const recompensaDeJuego = (premio) => {
  const p = norm(premio)
  return p.startsWith('card') ? 'cartas' : RECOMPENSA[p] || null
}

/** Casilla que devuelve el juego → casilla del tablero: cero revelado, número revelado o mina revelada (con su recompensa si es conocida). */
export const celdaDeJuego = (c) => {
  if (!c.mina) return c.v === 0 ? { t: 'zero' } : { t: 'num', v: c.v }
  const reward = recompensaDeJuego(c.premio)
  return reward ? { t: 'X', reward } : { t: 'X' }
}

/** Dinamita (pico 5) o pico de exploración (0 madera … 4 taladro). Los pendientes viejos no traen `pico`: eran dinamitas. */
export const esDinamita = (p) => p?.pico == null || p.pico === 5

/** Los cambios de tablero que produce un disparo o un pico: [{ r, c, cell }] con r/c desde 0. */
export const celdasDeDisparo = (p) => p.celdas.map((c) => ({ r: c.fila - 1, c: c.col - 1, cell: celdaDeJuego(c) }))

export const claveRC = (fila, col) => `${fila},${col}`
const kP = (w) => `p${w.fila},${w.col}` // misma clave que keyP de Registrar.jsx

/** Disparos del juego por casilla central. */
export const porRC = (shots) => new Map(shots.map((s) => [claveRC(s.fila, s.col), s]))

/**
 * Filas del plan que se marcarán «No disparado» al aprobar: sin disparo del juego, sin SP escrito a mano y sin cerrar.
 * `reg` es la hoja de registro (sp, skip, results).
 */
export function filasSinDisparar(plan, reg, shots) {
  const mapa = porRC(shots)
  return plan.filter((w) => {
    const k = kP(w)
    const res = reg.results?.[k]
    if (mapa.has(claveRC(w.fila, w.col)) || reg.skip?.[k]) return false
    if (res && (res.guardado || res.duplicado)) return false
    return String(reg.sp?.[k] ?? '').trim() === ''
  })
}

/** «3 ejecutados · 1 extra · 2 del plan sin disparar» */
export function resumenJuego(plan, reg, shots) {
  const mapa = porRC(shots)
  const ejecutados = plan.filter((w) => mapa.has(claveRC(w.fila, w.col))).length
  return { total: shots.length, ejecutados, extra: shots.length - ejecutados, sinDisparar: filasSinDisparar(plan, reg, shots).length }
}

// ---- lo que había en cada casilla antes de pintar un disparo (para poder rechazarlo, incluso tras recargar la página) ----
export function leerAntes() {
  try {
    const d = JSON.parse(leer(ANTES_KEY) || '{}')
    return d && typeof d === 'object' ? d : {}
  } catch {
    return {}
  }
}
const MAX_ANTES = 60
export function guardarAntes(id, lista) {
  const d = leerAntes()
  d[id] = lista
  const ids = Object.keys(d)
  for (const x of ids.slice(0, Math.max(0, ids.length - MAX_ANTES))) delete d[x]
  escribir(ANTES_KEY, JSON.stringify(d))
}
export function borrarAntes(ids) {
  const d = leerAntes()
  for (const id of ids) delete d[id]
  escribir(ANTES_KEY, Object.keys(d).length ? JSON.stringify(d) : '')
}

/** Cambios que devuelven el tablero a como estaba antes de pintar estos disparos (el último pintado se deshace primero). */
export function cambiosParaRechazar(shots, antes) {
  const out = []
  for (const p of [...shots].reverse()) for (const x of antes[p.id] || []) out.push({ r: x.r, c: x.c, cell: x.cell ?? null })
  return out
}
