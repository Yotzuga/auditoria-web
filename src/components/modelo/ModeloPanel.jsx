import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Crosshair, Power, RefreshCw, TriangleAlert } from 'lucide-react'
import { useModelo } from '../../lib/useModelo'
import { useJuego } from '../../lib/useJuego'
import { borrarAntes, cambiosParaRechazar, celdasDeDisparo, elegirScript, esDinamita, guardarAntes, estadoMapa, leerAntes, mismoMapa } from '../../lib/juego'
import { hhmm } from '../../lib/modelo'
import { revisar } from '../../lib/reglas'
import { MotorApagado, PideToken } from './Estado'
import Revisar from './Revisar'
import Plan from './Plan'
import Ranking from './Ranking'
import { emptyReg } from './Registrar'
import Resumen from './Resumen'
import Completar from './Completar'
import { EstadoScript, MapaDistinto, VincularMapa } from './ModoScript'
import Pago from './Pago'
import Picos from './Picos'
import { Spinner, StatusStrip } from './ui'

const TABS = ['Revisar', 'Plan', 'Picos', 'Ranking', 'Resumen']
const k = (r, c) => `${r},${c}`

/**
 * Panel lateral «Modelo»: habla con el motor local (bm2.py servir) sobre el tablero tal como se ve en pantalla.
 * `onOverlay` recibe lo que el tablero debe resaltar (casillas seguras, plan numerado, ventana elegida).
 */
export default function ModeloPanel({ map, active = true, onGo, onOverlay, completar, setCells }) {
  // Se queda montado (oculto) al volver a Auditoría: así no se pierde el plan, ni el SP que ya escribiste en Plan.
  const m = useModelo(map, active)
  const [tab, setTab] = useState('Revisar')
  const [umbral, setUmbral] = useState(75)
  const [orden, setOrden] = useState('sp') // cómo se ordena el ranking: 'sp' (SP esperado) | 'p100' (prob. de llegar a 100)
  const [focus, setFocus] = useState(null) // { r, c, w: ventana de la API, n }
  const [reg, setReg] = useState(emptyReg)

  // ---- Escucha del juego (siempre activa): las dinamitas que disparas llegan por el motor (buzón) y se dibujan en el tablero ----

  const { status, revisa, rank, lastRank, lastRetro, rankStale } = m
  const rev = revisa // fresco (mismo tablero)
  const planKey = lastRank?.analizado

  const J = useJuego({ enabled: status === 'ok', server: m.server, token: m.token })
  const mapRef = useRef(map)
  mapRef.current = map
  const aplicados = useRef(new Set(Object.keys(leerAntes()))) // disparos ya dibujados (se recuerdan al recargar la página)
  const [verAplic, setVerAplic] = useState(0)
  const { rows: mr, cols: mc, mines: mm, name: mn } = map
  // los de este mapa que ya están dibujados (a la espera de aprobar) y los que son de otro mapa
  const propios = useMemo(
    () => J.pendientes.filter((p) => esDinamita(p) && aplicados.current.has(p.id) && mismoMapa(p.mapa, { rows: mr, cols: mc, mines: mm, name: mn })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [J.pendientes, mr, mc, mm, mn, verAplic],
  )
  // los de otro mapa (distinto tamaño o vinculado a otro Mp##) y los que esperan a que vincules el mapa del juego
  const ajenos = useMemo(() => J.pendientes.filter((p) => estadoMapa(p.mapa, { rows: mr, cols: mc, mines: mm, name: mn }) === 'distinto'), [J.pendientes, mr, mc, mm, mn])
  const esperando = useMemo(() => J.pendientes.filter((p) => estadoMapa(p.mapa, { rows: mr, cols: mc, mines: mm, name: mn }) === 'sin-vincular').length, [J.pendientes, mr, mc, mm, mn])

  // llega un pico de este mapa (madera, hierro, diamante, martillo, taladro): es exploración, así que se dibuja directo en el
  // tablero y sale del buzón; no pasa por el plan ni por «Aprobar jugada» (Ctrl Z lo deshace si hiciera falta)
  const picosVistos = useRef(new Set())
  const descartarJ = J.descartar
  useEffect(() => {
    if (status !== 'ok') return
    const picos = J.pendientes.filter((p) => !esDinamita(p) && !picosVistos.current.has(p.id) && mismoMapa(p.mapa, { rows: mr, cols: mc, mines: mm, name: mn }))
    if (!picos.length) return
    picos.forEach((p) => picosVistos.current.add(p.id))
    setCells(picos.flatMap(celdasDeDisparo))
    descartarJ(picos.map((p) => p.id))
  }, [J.pendientes, descartarJ, status, mr, mc, mm, mn, setCells])

  // llega un disparo de dinamita de este mapa: se dibuja (solo lo disparado, sin correcciones) y se pasa a Plan para aprobarlo
  useEffect(() => {
    if (status !== 'ok') return
    const nuevos = J.pendientes.filter((p) => esDinamita(p) && !aplicados.current.has(p.id) && mismoMapa(p.mapa, { rows: mr, cols: mc, mines: mm, name: mn }))
    if (!nuevos.length) return
    const cells = mapRef.current.cells
    const cambios = []
    for (const p of nuevos) {
      const lista = celdasDeDisparo(p)
      guardarAntes(p.id, lista.map((x) => ({ r: x.r, c: x.c, cell: cells[`${x.r},${x.c}`] ?? null })))
      aplicados.current.add(p.id)
      cambios.push(...lista)
    }
    setCells(cambios)
    setVerAplic((v) => v + 1)
    setTab('Plan')
  }, [J.pendientes, status, mr, mc, mm, mn, setCells])

  // sacar del buzón (y olvidar) los disparos que se aprueban o se rechazan
  const olvidar = useCallback((ids) => {
    borrarAntes(ids)
    ids.forEach((id) => aplicados.current.delete(id))
    setVerAplic((v) => v + 1)
  }, [])
  const aprobado = useCallback(
    async (ids) => {
      if (!(await J.descartar(ids))) return m.setError({ text: 'Se guardó, pero no se pudo avisar al motor para vaciar el buzón. Se ignorará al reintentar.' })
      olvidar(ids)
    },
    [J, olvidar, m],
  )
  const rechazar = useCallback(async () => {
    const ids = propios.map((p) => p.id)
    if (!(await J.descartar(ids))) {
      m.setError({ text: 'No se pudo avisar al motor para descartar los disparos. Reintenta.' })
      return false
    }
    const cambios = cambiosParaRechazar(propios, leerAntes())
    if (cambios.length) setCells(cambios)
    olvidar(ids)
    return true
  }, [propios, J, olvidar, setCells, m])
  const juego = useMemo(() => ({ shots: propios, aprobado, rechazar }), [propios, aprobado, rechazar])
  // el latido del juego que corresponde a ESTE mapa (si la escucha corre en dos navegadores, cada uno tiene el suyo)
  const script = useMemo(() => elegirScript(J.scripts, { rows: mr, cols: mc, mines: mm, name: mn }), [J.scripts, mr, mc, mm, mn])
  const estadoJuego = status === 'ok' && script?.conectado ? estadoMapa(script.mapa, map) : 'ninguno'
  const mapaDistinto = estadoJuego === 'distinto'
  const sinVincular = estadoJuego === 'sin-vincular'
  const [vinculando, setVinculando] = useState(false)
  const vincular = async () => {
    setVinculando(true)
    const ok = await J.vincular(script.mapa.creado, String(map.name).trim())
    setVinculando(false)
    if (!ok) m.setError({ text: 'No se pudo vincular el mapa. Revisa que el motor esté encendido y que el mapa del juego traiga su fecha de creación.' })
  }

  // un plan nuevo (o otro mapa) empieza una hoja de registro limpia
  useEffect(() => setReg(emptyReg()), [planKey, map.id])
  useEffect(() => setFocus(null), [tab, map.id])

  // ---- lo que el tablero resalta -------------------------------------------------------------------------------
  const overlay = useMemo(() => {
    const rings = {}
    const badges = {}
    const win = []
    if (active && status === 'ok') {
      for (const c of rev?.casillas_seguras || []) rings[k(c.fila - 1, c.col - 1)] = 'safe'
      for (const c of rev?.minas_seguras || []) rings[k(c.fila - 1, c.col - 1)] = 'mine'
      for (const i of rev?.inconsistencias || []) rings[k(i.fila - 1, i.col - 1)] = 'bad'
      if (tab === 'Picos' && m.lastExplora) {
        m.lastExplora.celdas?.forEach((c, i) => {
          rings[k(c.fila - 1, c.col - 1)] = 'safe'
          badges[k(c.fila - 1, c.col - 1)] = i + 1
        })
      }
      if ((tab === 'Plan' || tab === 'Ranking') && lastRank) {
        const list = tab === 'Plan' ? lastRank.plan : lastRank.top
        list?.forEach((w, i) => {
          rings[k(w.fila - 1, w.col - 1)] = 'safe'
          badges[k(w.fila - 1, w.col - 1)] = i + 1
        })
      }
      // disparos del juego sin aprobar: borde punteado en las casillas que abrieron y «D1, D2…» en el centro
      propios.forEach((p, i) => {
        for (const c of p.celdas) rings[k(c.fila - 1, c.col - 1)] = 'prev'
        badges[k(p.fila - 1, p.col - 1)] = `D${i + 1}`
      })
      if (focus?.w) {
        for (let r = focus.w.f0; r <= focus.w.f1; r++) for (let c = focus.w.c0; c <= focus.w.c1; c++) win.push(k(r - 1, c - 1))
      }
    }
    return { rings, badges, win }
  }, [active, status, rev, lastRank, tab, focus, propios, m.lastExplora])
  useEffect(() => onOverlay?.(overlay), [overlay, onOverlay])
  useEffect(() => () => onOverlay?.(null), [onOverlay])

  const onFocus = (w) => {
    setFocus({ r: w.fila - 1, c: w.col - 1, w: w.ventana })
    onGo({ r: w.fila - 1, c: w.col - 1 })
  }

  const calc = async (o = orden, ir = true) => {
    // recalcular reemplaza la foto base del tablero: con disparos del juego sin aprobar, su S se perdería
    if (propios.length) return m.setError({ text: 'Aprueba o rechaza los disparos del juego antes de recalcular el plan.' })
    const d = await m.calcPlan(umbral, o)
    if (d && ir) setTab('Plan')
  }
  const cambiaOrden = (o) => {
    setOrden(o)
    calc(o, false)
  }
  // la pestaña Picos solo calcula cuando pulsas «Recalcular» (es pesado); si el tablero cambia, avisa que está desactualizada
  const { doExplora } = m

  // la pestaña Resumen lee todos los disparos: se pide al abrirla
  const { doResumen } = m
  useEffect(() => {
    if (active && status === 'ok' && tab === 'Resumen') doResumen()
  }, [active, status, tab, doResumen])

  // "#" con un único hueco: aviso suave que se calcula aquí mismo con el tablero (no depende del motor)
  const huecos = useMemo(() => revisar(map).issues.filter((i) => i.rule === 'HASH-UN-HUECO'), [map])

  const modeloObj = lastRetro || lastRank?.modelo
  const retro = lastRetro?.retroalimentacion
  // el «Modelo de pago» general (todos los mapas) vive en Ranking; lo de este mapa se ve en la tarjeta de neto del Plan
  const pago = (
    <Pago
      modelo={modeloObj}
      calibracion={retro?.calibracion}
      motor={lastRank?.motor}
      actualizado={rev?.analizado ? hhmm(rev.analizado) : null}
      onImport={async (filas) => {
        const d = await m.importHistory(filas)
        if (d && d.ok !== false) m.doRetro()
        return d
      }}
    />
  )

  const canCalc = !!rev && !(rev.inconsistencias?.length) && rev.factible !== false
  const off = status === 'off'
  const auth = status === 'auth'
  const apagado = status === 'apagado'

  const sub =
    apagado ? <span className="text-ink-3">Motor apagado en este navegador</span>
    : off ? <span className="text-danger">Sin conexión con el motor local</span>
    : auth ? <span className="text-accent">El motor pide un token</span>
    : rev ? `Analizado a las ${hhmm(rev.analizado)} · precisión ${rev.precision}`
    : 'Conectando con el motor…'

  return (
    <aside className={`${active ? 'flex' : 'hidden'} w-[520px] shrink-0 flex-col border-l border-line bg-surface max-xl:w-[490px] max-lg:w-full max-lg:border-l-0 max-lg:border-t`}>
      <div className="flex shrink-0 flex-col gap-4 px-6 pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <Crosshair size={18} className="text-model" />
              <h2 className="text-lg font-semibold tracking-[-0.01em]">Modelo</h2>
            </div>
            <span className="truncate font-num text-[11px] text-ink-3">{sub}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={!apagado}
            onClick={() => m.setEncendido(apagado)}
            title={apagado ? 'Encender: este navegador vuelve a hablar con el motor' : 'Apagar: este navegador deja de pedirle cosas al motor'}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-[10px] border px-3 text-[13px] font-medium hover:brightness-125 ${
              apagado ? 'border-line bg-surface-2 text-ink-3' : 'border-success/50 bg-success-soft text-success'
            }`}
          >
            <Power size={14} />
            Motor
            <span className={`relative h-[18px] w-8 rounded-full ${apagado ? 'bg-line' : 'bg-success'}`}>
              <span className={`absolute top-[2px] size-[14px] rounded-full bg-bg transition-all ${apagado ? 'left-[2px]' : 'left-[16px]'}`} />
            </span>
          </button>
          <button
            type="button"
            onClick={() => (off || auth ? m.connect() : (m.doRevisa(), m.doRetro()))}
            disabled={apagado || (off || auth ? status === 'checking' : m.busy.revisa)}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-3.5 text-[13px] font-medium hover:brightness-125 disabled:opacity-60 ${off || auth ? 'text-ink-3' : ''}`}
          >
            {m.busy.revisa || status === 'checking' ? <Spinner size={14} /> : <RefreshCw size={14} />}
            Recalcular
          </button>
          </div>
        </div>
        {status === 'ok' && <EstadoScript script={script} estado={estadoJuego} nombre={map.name} recibidos={propios.length} ultima={propios.at(-1)?.recibido} />}
        <div role="tablist" className="grid grid-cols-5 gap-1 rounded-xl border border-line bg-bg p-1">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t)
                m.setError(null)
              }}
              disabled={off || auth || apagado}
              className={`h-8 rounded-lg text-xs sm:text-[13px] ${tab === t ? 'bg-surface-2 font-semibold text-ink' : 'font-medium text-ink-2 hover:text-ink'} ${off || auth || apagado ? 'opacity-45' : ''}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden px-6 pb-5 pt-4 [&>*]:shrink-0">
        {apagado && (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-bg px-4 py-4">
            <div className="flex items-center gap-2.5">
              <Power size={16} className="text-ink-3" />
              <span className="text-[13px] font-semibold">Motor apagado en este navegador</span>
            </div>
            <span className="text-xs leading-relaxed text-ink-2">
              Auditoría no le pide nada al motor desde aquí (ni el buzón del juego). Úsalo cuando tengas Auditoría abierta en otro
              navegador. El tablero y el guardado siguen funcionando igual.
            </span>
            <button
              type="button"
              onClick={() => m.setEncendido(true)}
              className="flex h-9 items-center gap-2 rounded-[10px] border border-success/50 bg-success-soft px-3.5 text-[13px] font-medium text-success hover:brightness-125"
            >
              <Power size={14} /> Encender
            </button>
          </div>
        )}
        {off && <MotorApagado server={m.server} lastTry={m.lastTry} message={m.offMsg} checking={false} onRetry={m.connect} onServer={m.setServer} />}
        {auth && <PideToken message={m.authMsg} hadToken={!!m.token} checking={false} onToken={m.setToken} onForget={m.forgetToken} />}

        {status === 'checking' && !rev && (
          <div className="flex items-center gap-2.5 py-6 text-[13px] text-ink-2">
            <Spinner /> Conectando con el motor…
          </div>
        )}

        {status === 'ok' && (
          <>
            {m.error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger/[0.07] px-3.5 py-3 text-[13px] text-danger">
                <TriangleAlert size={15} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <span>{m.error.text}</span>
                  {m.error.inconsistencias?.length > 0 && (
                    <span className="mt-1 block font-num text-xs">{m.error.inconsistencias.map((i) => `${i.tipo} ${i.fila},${i.col}`).join(' · ')}</span>
                  )}
                </div>
              </div>
            )}

            {sinVincular && <VincularMapa juego={script.mapa} map={map} esperando={esperando} busy={vinculando} onVincular={vincular} />}
            {mapaDistinto && <MapaDistinto juego={script.mapa} map={map} ajenos={ajenos.length} onRetry={J.refrescar} onIgnore={() => J.descartar(ajenos.map((p) => p.id))} onVincular={vincular} busy={vinculando} />}

            {(tab === 'Revisar' || tab === 'Plan') && <Completar completar={completar} />}

            {tab === 'Revisar' && (rev ? <Revisar d={rev} onGo={onGo} onPlan={() => calc()} planning={m.busy.rank} huecos={huecos} /> : m.lastRevisa && <Revisar d={m.lastRevisa} onGo={onGo} onPlan={() => calc()} planning={m.busy.rank} huecos={huecos} />)}

            {tab === 'Ranking' && <StatusStrip revisa={rev || m.lastRevisa} rank={lastRank} onGo={onGo} />}

            {tab === 'Plan' && (
              <Plan
                rank={lastRank}
                stale={rankStale}
                umbral={umbral}
                onUmbral={setUmbral}
                onCalc={() => calc()}
                calc={m.busy.rank}
                canCalc={canCalc}
                focus={focus}
                onFocus={onFocus}
                onTab={setTab}
                mapaNombre={map.name}
                juego={juego}
                registro={{
                  retro: lastRetro,
                  retroFresh: !!m.retro,
                  juegoShots: propios,
                  reg,
                  setReg,
                  saveShots: m.saveShots,
                  afterSave: () => {
                    m.doRetro()
                    doResumen()
                  },
                  onGo,
                  board: { rows: map.rows, cols: map.cols },
                }}
              />
            )}
            {tab === 'Ranking' && <Ranking rank={lastRank} focus={focus} onFocus={onFocus} onTab={setTab} pagoSlot={pago} onOrden={cambiaOrden} calc={m.busy.rank} />}
            {tab === 'Picos' && (
              <Picos
                d={m.explora || m.lastExplora}
                busy={m.busy.explora}
                stale={m.exploraStale}
                onCalc={doExplora}
                focus={focus}
                onFocus={(c) => {
                  setFocus({ r: c.fila - 1, c: c.col - 1 })
                  onGo({ r: c.fila - 1, c: c.col - 1 })
                }}
              />
            )}
            {tab === 'Resumen' && <Resumen d={m.resumen} busy={m.busy.resumen} onReload={doResumen} mapaNombre={map.name} />}
          </>
        )}
      </div>
    </aside>
  )
}
