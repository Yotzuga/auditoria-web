import { useCallback, useEffect, useRef, useState } from 'react'
import { call } from './modelo'

const CADA_MS = 2500
// cambia si llegan o se van disparos, o si el motor les pone (o cambia) el nombre del mapa al vincularlo
const firmaDe = (lista) => JSON.stringify(lista.map((x) => `${x.id}|${x.mapa?.nombre || ''}`))

/**
 * Buzón de disparos del juego (el script del navegador los deja en el motor; aquí solo se leen).
 * Mientras `enabled`, pregunta cada 2,5 s (en pausa si la pestaña está oculta). Devuelve:
 *   pendientes  disparos de dinamita sin aprobar ni rechazar (ya calculados por el motor: fila, col, S, SP, celdas…)
 *   scripts     [{ conectado, mapa }] — un latido por mapa del juego (del más reciente al más viejo); usa elegirScript()
 *   script      el más reciente (atajo)
 *   error       texto si el motor no contestó (null si todo bien)
 * Solo lee y descarta; no toca el tablero.
 */
export function useJuego({ enabled, server, token }) {
  const [pendientes, setPendientes] = useState([])
  const [scripts, setScripts] = useState([])
  const [error, setError] = useState(null)
  const [tick, setTick] = useState(0)
  const firma = useRef({ p: '', s: '' })

  useEffect(() => {
    if (!enabled) {
      firma.current = { p: '', s: '' }
      setPendientes([])
      setScripts([])
      setError(null)
      return undefined
    }
    let vivo = true
    let ctl = null
    const ir = async () => {
      ctl?.abort()
      ctl = new AbortController()
      try {
        const d = await call(server, '/juego/pendientes', undefined, ctl.signal, token)
        if (!vivo) return
        // solo se actualiza el estado si algo cambió de verdad (así los efectos que miran los disparos no se repiten cada 2,5 s)
        const p = d.pendientes || []
        const fp = firmaDe(p)
        if (fp !== firma.current.p) {
          firma.current.p = fp
          setPendientes(p)
        }
        // motores viejos solo mandan «script»; los nuevos, un latido por mapa en «scripts»
        const crudos = Array.isArray(d.scripts) ? d.scripts : d.script ? [d.script] : []
        const s = crudos.map((x) => ({ conectado: !!x.conectado, mapa: x.mapa || null }))
        const fs = JSON.stringify(s)
        if (fs !== firma.current.s) {
          firma.current.s = fs
          setScripts(s)
        }
        setError(null)
      } catch (e) {
        if (e?.name === 'AbortError' || !vivo) return
        setError(e.message || 'No se pudo leer el buzón del juego')
      }
    }
    ir()
    const t = setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) ir()
    }, CADA_MS)
    return () => {
      vivo = false
      clearInterval(t)
      ctl?.abort()
    }
  }, [enabled, server, token, tick])

  const refrescar = useCallback(() => setTick((n) => n + 1), [])

  /** Quita disparos del buzón (al aprobarlos o rechazarlos). Devuelve true si el motor lo confirmó. */
  const descartar = useCallback(
    async (ids) => {
      if (!ids?.length) return true
      try {
        await call(server, '/juego/descartar', { ids }, undefined, token)
      } catch {
        return false
      }
      const fuera = new Set(ids)
      setPendientes((lista) => {
        const nueva = lista.filter((p) => !fuera.has(p.id))
        firma.current.p = firmaDe(nueva)
        return nueva
      })
      return true
    },
    [server, token],
  )

  /** «Este mapa del juego es Mp64»: el motor lo recuerda por la fecha de creación del mapa del juego. True si lo confirmó. */
  const vincular = useCallback(
    async (creado, nombre) => {
      try {
        await call(server, '/juego/vincular', { creado, nombre }, undefined, token)
      } catch {
        return false
      }
      setTick((n) => n + 1) // vuelve a leer el buzón ya con el nombre
      return true
    },
    [server, token],
  )

  return { pendientes, scripts, script: scripts[0] || null, error, refrescar, descartar, vincular }
}
