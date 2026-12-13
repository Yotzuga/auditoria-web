import { CircleAlert, Crosshair, ListChecks, Minus, MousePointerClick, OctagonAlert, Plus, RefreshCw, Save, TrendingUp } from 'lucide-react'
import { Cta, Empty, Note, Spinner, card, rcText } from './ui'
import { Banners, Detectados, Manual, PlanRow, useRegistro } from './Registrar'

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
export default function Plan({ rank, stale, umbral, onUmbral, onCalc, calc, canCalc, focus, onFocus, onTab, pagoSlot, registro }) {
  const R = useRegistro({ ...registro, plan: rank?.plan || [] })
  const { reg, setReg, onGo, board } = registro
  const plan = rank?.plan || []
  const porUbicar = rank?.motor?.minas_por_ubicar
  const sig = rank?.siguiente_fuera_del_plan
  const neto = rank?.neto_plan
  const changed = rank && umbral !== rank.umbral
  const pick = (w) => onFocus(w)

  // Enter → siguiente SP · Shift+Enter → anterior · Ctrl+Enter → guardar
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      R.doSave()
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
                    <PlanRow key={`${w.fila},${w.col}`} w={w} i={i} reg={reg} setReg={setReg} onGo={onGo} on={focus?.r === w.fila - 1 && focus?.c === w.col - 1} onPick={pick} />
                  ))}
                  <p className="px-1 pt-1 text-[11px] text-ink-3">Enter: siguiente · Ctrl Enter: guardar</p>
                </div>
              )}
            </>
          )}
        </>
      )}

      <Detectados R={R} reg={reg} setReg={setReg} onGo={onGo} onPick={pick} />
      <Manual reg={reg} setReg={setReg} board={board} />

      {rank && plan.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3.5 text-[13px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-ink-2">Neto esperado del plan</span>
            <span className="flex items-baseline gap-3">
              <span className="text-xs text-ink-3">{plan.length} × 100 SP de dinamita</span>
              <span className={`font-num text-[15px] font-semibold ${neto >= 0 ? 'text-success' : 'text-danger'}`}>{neto >= 0 ? '+' : '−'}{Math.abs(neto)} SP</span>
            </span>
          </div>
          {sig && (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-ink-2">Siguiente mejor fuera del plan</span>
              <span className="font-num text-[13px] font-semibold">{rcText(sig.fila, sig.col)} · ~{Math.round(sig.sp_esperado)}</span>
            </div>
          )}
        </div>
      )}
      {rank?.motor?.convergio === false && (
        <Note>El muestreo no convergió del todo (R-hat {rank.motor.rhat_max}, ESS {Math.round(rank.motor.ess_min)}): trata las probabilidades con cuidado o repite el cálculo.</Note>
      )}
      {pagoSlot}

      {R.problems.length > 0 && (
        <div className="flex flex-col gap-1">
          {R.problems.slice(0, 3).map((p) => <p key={p} className="flex items-start gap-1.5 text-xs text-danger"><CircleAlert size={13} className="mt-px shrink-0" />{p}</p>)}
        </div>
      )}

      <div className="pointer-events-none sticky -bottom-5 -mx-1 mt-auto flex flex-col gap-2.5 bg-gradient-to-t from-surface from-75% to-transparent px-1 pb-5 pt-4 [&>*]:pointer-events-auto">
        <Cta icon={Save} onClick={R.doSave} busy={R.saving} disabled={!R.pending.length || R.problems.length > 0}>
          {R.saving ? 'Guardando…' : R.pending.length ? `Guardar ${R.pending.length} ${R.pending.length === 1 ? 'disparo' : 'disparos'} y actualizar modelo` : 'Escribe el SP de lo que disparaste'}
        </Cta>
        <p className="px-1 text-center text-[11px] leading-snug text-ink-3">
          {R.warnRows.length
            ? `${R.warnRows.map(([, r]) => rcText(r.fila, r.col)).join(', ')} no se guardó: ordena el tablero y vuelve a guardar. Lo que escribiste se conserva.`
            : `Las filas sin SP o marcadas como «No disparé» se ignoran.${R.anyOld ? ' Los de una foto base anterior se registran contra esa foto.' : ''}`}
        </p>
      </div>
    </div>
  )
}
