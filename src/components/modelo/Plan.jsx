import { useState } from 'react'
import { CircleAlert, Crosshair, ListChecks, Minus, MousePointerClick, OctagonAlert, Plus, RefreshCw, Save, TrendingUp } from 'lucide-react'
import { Cta, Empty, Note, Spinner, card, rcText } from './ui'
import { Banners, Detectados, Manual, PlanRow, keyD, keyP, limpiarJuego, useRegistro } from './Registrar'
import { BandaVistaPrevia, BarraAprobar } from './ModoScript'
import { claveRC, filasSinDisparar, porRC, resumenJuego } from '../../lib/juego'

function Stale({ onRecalc, busy }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-accent-mid bg-accent-soft/40 px-3.5 py-2.5">
      <span className="text-xs leading-snug text-accent">El tablero cambió desde que se calculó este plan. Recalcula para que cuente lo nuevo.</span>
      <button type="button" onClick={onRecalc} disabled={busy} className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-[#1A1305] disabled:opacity-60">
        {busy ? <Spinner size={13} /> : <RefreshCw size={13} />}
        Recalcular
      </button>
    </div>
  )
}

/** ¿Conviene seguir disparando en este mapa? Lo decide el motor según el SP esperado de la mejor ventana. */
function Parar({ p }) {
  if (!p?.mensaje) return null
  const stop = p.recomendar
  return (
    <div className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 ${stop ? 'border-danger/40 bg-danger/[0.07]' : 'border-line bg-bg'}`}>
      <span className={`mt-px flex size-7 shrink-0 items-center justify-center rounded-full ${stop ? 'bg-danger/15' : 'bg-success-soft'}`}>
        {stop ? <OctagonAlert size={14} className="text-danger" /> : <TrendingUp size={14} className="text-success" />}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={`text-[13px] font-semibold ${stop ? 'text-danger' : ''}`}>{stop ? 'Conviene parar en este mapa' : 'Todavía conviene disparar'}</span>
        <span className="text-xs leading-snug text-ink-2">{p.mensaje}</span>
        <span className="text-[11px] text-ink-3">{p.disparos_en_mapa} {p.disparos_en_mapa === 1 ? 'disparo registrado' : 'disparos registrados'} en este mapa</span>
      </div>
    </div>
  )
}

const sg = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0')
const tono = (v) => (v >= 0 ? 'text-success' : 'text-danger')

/**
 * Neto del plan (SP esperado − 100 por disparo). «Planeado» se recalcula al marcar filas como «No disparé». «Real» sale apenas
 * llega el primer disparo del juego (pendientes de aprobar + guardados). Debajo, lo acumulado en todo este mapa (viene del motor y se refresca al guardar).
 */
function NetoPlan({ plan, reg, neto, mapa, mapaNombre, shots = [] }) {
  const activos = plan.filter((w) => !reg.skip[keyP(w)])
  const sin = plan.length - activos.length
  // sin filas descartadas se usa el neto del motor tal cual; con descartadas se recalcula con lo que queda
  const planeado = sin === 0 ? neto : Math.round(activos.reduce((s, w) => s + (w.sp_esperado - 100), 0))
  // real: lo guardado en esta hoja (plan, detectados y manuales); no cuentan los duplicados ni los que quedaron con aviso
  const guardados = Object.values(reg.results).filter((x) => x?.guardado && !x.duplicado && !x.sin_actualizar?.length && Number.isFinite(x.sp))
  // + los disparos del juego que aún esperan «Aprobar jugada» (su SP ya lo dio el juego)
  const pend = shots.filter((s) => Number.isFinite(s.SP))
  const nReal = guardados.length + pend.length
  const real = nReal ? guardados.reduce((s, x) => s + (x.sp - 100), 0) + pend.reduce((s, x) => s + (x.SP - 100), 0) : null
  const verPlan = plan.length > 0
  const verMapa = mapa?.total > 0
  if (!verPlan && !verMapa) return null
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-accent-mid bg-accent-soft/40 px-4 py-3.5">
      {verPlan && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="whitespace-nowrap text-[13px] font-semibold">Neto esperado del plan</span>
            <span className="text-[11px] text-ink-3">
              {activos.length} {activos.length === 1 ? 'disparo' : 'disparos'} × 100 SP{sin > 0 ? ` · ${sin} sin disparar` : ''}
            </span>
          </div>
          <div className="flex shrink-0 items-stretch gap-3.5">
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-[10px] text-ink-3">Planeado</span>
              <span className="flex items-baseline gap-1.5">
                {sin > 0 && neto !== planeado && <span className="font-num text-xs text-ink-3 line-through">{sg(neto)}</span>}
                <span className="font-num text-[17px] font-semibold text-accent">{sg(planeado)} SP</span>
              </span>
            </div>
            {real != null && (
              <>
                <span className="w-px self-stretch bg-line" />
                <div className="flex flex-col items-end gap-0.5">
                  <span className="text-[10px] text-ink-3">
                    Real ({nReal} {nReal === 1 ? 'disparo' : 'disparos'}{pend.length ? ` · ${pend.length} sin aprobar` : ''})
                  </span>
                  <span className={`font-num text-[17px] font-semibold ${tono(real)}`}>{sg(real)} SP</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {verMapa && (
        <div className={`flex items-baseline justify-between gap-3 text-xs ${verPlan ? 'border-t border-accent-mid/50 pt-2.5' : ''}`}>
          <span className="text-ink-2">
            En {mapaNombre || 'este mapa'} · <span className="font-num">{mapa.total}</span> {mapa.total === 1 ? 'disparo' : 'disparos'}
            {mapa.promedio_sp != null && <span className="text-ink-3"> · prom. <span className="font-num">{Math.round(mapa.promedio_sp)}</span> SP</span>}
          </span>
          <span className={`font-num text-[15px] font-semibold ${tono(mapa.neto_sp ?? 0)}`}>{sg(mapa.neto_sp ?? 0)} SP</span>
        </div>
      )}
    </div>
  )
}

function Umbral({ value, onChange }) {
  return (
    <div className="flex items-center gap-1 rounded-[10px] border border-line bg-bg p-1">
      <button type="button" aria-label="Bajar el mínimo" onClick={() => onChange(Math.max(50, value - 1))} className="flex size-7 items-center justify-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink">
        <Minus size={13} />
      </button>
      <span className="min-w-[58px] text-center font-num text-xs font-medium">SP ≥ {value}</span>
      <button type="button" aria-label="Subir el mínimo" onClick={() => onChange(Math.min(100, value + 1))} className="flex size-7 items-center justify-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink">
        <Plus size={13} />
      </button>
    </div>
  )
}

/** Pestaña «Plan»: los disparos sin solapes, con su SP real para registrarlos ahí mismo (Enter: siguiente · Ctrl Enter: guardar). */
export default function Plan({ rank, stale, umbral, onUmbral, onCalc, calc, canCalc, focus, onFocus, onTab, mapaNombre, registro, juego }) {
  const R = useRegistro({ ...registro, plan: rank?.plan || [] })
  const { reg, setReg, onGo, board } = registro
  const plan = rank?.plan || []
  const porUbicar = rank?.motor?.minas_por_ubicar
  const neto = rank?.neto_plan ?? 0
  const mapa = registro.retro?.retroalimentacion?.disparos_mapa
  const changed = rank && umbral !== rank.umbral
  const pick = (w) => onFocus(w)

  // ---- Modo script: disparos del juego ya dibujados en el tablero, a la espera de «Aprobar jugada» ----
  const shots = juego?.shots || []
  const shotsMap = porRC(shots)
  const [aprobando, setAprobando] = useState(false)
  const detectadosAhora = registro.retro?.retroalimentacion?.sin_registrar || []
  // dónde se guardará cada disparo del juego: fila del plan, «detectado» o extra (null = el motor aún no lo detectó)
  const claveDe = (s) => {
    const w = plan.find((x) => x.fila === s.fila && x.col === s.col)
    if (w) return keyP(w)
    const d = detectadosAhora.find((x) => x.foto === 0 && x.fila === s.fila && x.col === s.col)
    if (d) return keyD(d)
    const e = reg.extra.find((x) => x.jid === s.id)
    return e ? `e${e.id}` : null
  }
  const sinClave = shots.filter((s) => !claveDe(s)).length
  const bloqueo = sinClave
    ? `Esperando que el motor detecte ${sinClave} ${sinClave === 1 ? 'disparo' : 'disparos'}…`
    : R.problems.length
      ? 'Revisa el SP marcado en rojo antes de aprobar.'
      : null

  const aprobar = async () => {
    if (aprobando || bloqueo || !shots.length) return
    setAprobando(true)
    // lo que se planeó y no se disparó queda como «No disparado» (lo que disparas manda; el plan es una referencia)
    const sin = filasSinDisparar(plan, reg, shots)
    if (sin.length) setReg((r) => ({ ...r, skip: { ...r.skip, ...Object.fromEntries(sin.map((w) => [keyP(w), true])) } }))
    const claves = shots.map(claveDe)
    const antes = reg.results
    const out = await R.doSave()
    const listo = (k, res) => !!(res?.[k]?.guardado || res?.[k]?.duplicado)
    if ((!out || !out.error) && claves.every((k) => listo(k, out.results) || listo(k, antes))) await juego.aprobado(shots.map((s) => s.id))
    setAprobando(false)
  }
  const rechazar = async () => {
    if (aprobando) return
    setAprobando(true)
    const ok = await juego.rechazar()
    if (ok) setReg(limpiarJuego)
    setAprobando(false)
  }

  // Enter → siguiente SP · Shift+Enter → anterior · Ctrl+Enter → guardar
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      if (shots.length) aprobar()
      else R.doSave()
      return
    }
    if (!e.target.matches?.('input[data-sp]')) return
    e.preventDefault()
    const inputs = [...e.currentTarget.querySelectorAll('input[data-sp]:not(:disabled)')]
    const next = inputs[inputs.indexOf(e.target) + (e.shiftKey ? -1 : 1)]
    if (next) {
      next.focus()
      next.select()
    }
  }

  const sinPlan = !rank
  const soloClics = !!rank && plan.length === 0 && porUbicar === 0

  return (
    <div className="contents" onKeyDown={onKeyDown}>
      <Banners reg={reg} R={R} />
      {shots.length > 0 && <BandaVistaPrevia n={shots.length} />}
      {sinPlan ? (
        <Empty
          icon={Crosshair}
          title="Todavía no hay plan"
          text={canCalc ? 'Calcula el plan para ver qué ventanas de 3×3 valen la dinamita.' : 'Primero corrige lo que marca Revisar; con el tablero en orden se puede calcular el plan.'}
        >
          {canCalc ? (
            <button type="button" onClick={onCalc} disabled={calc} className="mt-1 flex h-10 items-center gap-2 rounded-[10px] bg-accent px-4 text-[13px] font-semibold text-[#1A1305] disabled:opacity-60">
              {calc ? <Spinner /> : <Crosshair size={15} />}
              Calcular plan
            </button>
          ) : (
            <button type="button" onClick={() => onTab('Revisar')} className="mt-1 flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-4 text-[13px] font-medium hover:brightness-125">
              <ListChecks size={15} />
              Ir a Revisar
            </button>
          )}
        </Empty>
      ) : (
        <>
          {stale && <Stale onRecalc={onCalc} busy={calc} />}
          <Parar p={rank.parar} />
          <NetoPlan plan={plan} reg={reg} neto={neto} mapa={mapa} mapaNombre={mapaNombre} shots={shots} />
          {soloClics ? (
            <Empty icon={MousePointerClick} title="No quedan minas por ubicar: solo clics gratis" text="Todas las minas del mapa ya están identificadas. Abre las casillas seguras sin gastar dinamita.">
              <button type="button" onClick={() => onTab('Revisar')} className="mt-1 flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-4 text-[13px] font-medium hover:brightness-125">
                <ListChecks size={15} />
                Ver clics gratis en Revisar
              </button>
            </Empty>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 px-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-[15px] font-semibold">Plan sin solapes</span>
                  <span className="text-xs text-ink-3">{plan.length} {plan.length === 1 ? 'disparo' : 'disparos'}{rank.orden === 'p100' ? ' · por P≥100' : ''}</span>
                </div>
                <Umbral value={umbral} onChange={onUmbral} />
              </div>
              {changed && (
                <button type="button" onClick={onCalc} disabled={calc} className="flex h-9 items-center justify-center gap-2 rounded-[10px] border border-line bg-surface-2 text-xs font-medium hover:brightness-125 disabled:opacity-60">
                  {calc ? <Spinner size={13} /> : <RefreshCw size={13} />}
                  Recalcular con SP ≥ {umbral}
                </button>
              )}
              {plan.length === 0 ? (
                <div className={`${card} px-4 py-6 text-center text-[13px] text-ink-2`}>Ninguna ventana alcanza SP ≥ {rank.umbral}.</div>
              ) : (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2.5 px-2.5 text-[10px] text-ink-3">
                    <span className="w-[22px] shrink-0" />
                    <span className="min-w-0 flex-1">Disparo</span>
                    <span className="w-11 shrink-0 text-right">SP esp</span>
                    <span className="w-[72px] shrink-0 text-right">SP real</span>
                    <span className="w-[72px] shrink-0" />
                  </div>
                  {plan.map((w, i) => (
                    <PlanRow key={`${w.fila},${w.col}`} w={w} i={i} reg={reg} setReg={setReg} onGo={onGo} on={focus?.r === w.fila - 1 && focus?.c === w.col - 1} onPick={pick} juego={shotsMap.get(claveRC(w.fila, w.col))} />
                  ))}
                  <p className="px-1 pt-1 text-[11px] text-ink-3">Enter: siguiente · Ctrl Enter: guardar</p>
                </div>
              )}
            </>
          )}
        </>
      )}

      <Detectados R={R} reg={reg} setReg={setReg} onGo={onGo} onPick={pick} juegoMap={shotsMap} />
      <Manual reg={reg} setReg={setReg} board={board} />

      {rank?.motor?.convergio === false && (
        <Note>El muestreo no convergió del todo (R-hat {rank.motor.rhat_max}, ESS {Math.round(rank.motor.ess_min)}): trata las probabilidades con cuidado o repite el cálculo.</Note>
      )}

      {R.problems.length > 0 && (
        <div className="flex flex-col gap-1">
          {R.problems.slice(0, 3).map((p) => <p key={p} className="flex items-start gap-1.5 text-xs text-danger"><CircleAlert size={13} className="mt-px shrink-0" />{p}</p>)}
        </div>
      )}

      <div className="pointer-events-none sticky -bottom-5 -mx-1 mt-auto flex flex-col gap-2.5 bg-gradient-to-t from-surface from-75% to-transparent px-1 pb-5 pt-4 [&>*]:pointer-events-auto">
        {shots.length > 0 ? (
          <BarraAprobar resumen={resumenJuego(plan, reg, shots)} busy={aprobando || R.saving} bloqueo={bloqueo} onAprobar={aprobar} onRechazar={rechazar} />
        ) : (
          <Cta icon={Save} onClick={R.doSave} busy={R.saving} disabled={!R.pending.length || R.problems.length > 0}>
            {R.saving ? 'Guardando…' : R.pending.length ? `Guardar ${R.pending.length} ${R.pending.length === 1 ? 'disparo' : 'disparos'} y actualizar modelo` : 'Escribe el SP de lo que disparaste'}
          </Cta>
        )}
        <p className="px-1 text-center text-[11px] leading-snug text-ink-3">
          {R.warnRows.length
            ? `${R.warnRows.map(([, r]) => rcText(r.fila, r.col)).join(', ')} no se guardó: ordena el tablero y vuelve a guardar. Lo que escribiste se conserva.`
            : `Las filas sin SP o marcadas como «No disparé» se ignoran.${R.anyOld ? ' Los de una foto base anterior se registran contra esa foto.' : ''}`}
        </p>
      </div>
    </div>
  )
}
