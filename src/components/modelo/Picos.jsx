import { useEffect, useState } from 'react'
import { Pickaxe, RefreshCw } from 'lucide-react'
import { Empty, Spinner, card, rcText } from './ui'

// Pestaña «Picos»: dónde usar madera, hierro o diamante para explorar (lo calcula el motor en /explora).
// Martillo y taladro no se sugieren: no se usan para explorar.

const PICOS = [
  ['madera', 'Madera'],
  ['hierro', 'Hierro'],
  ['diamante', 'Diamante'],
]
const pct = (p) => (p == null ? '—' : `${Math.round(p * 100)}%`)
const sg = (v) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(0)}`)

/** «lista» o «en 34 min» según lo que dijo el juego la última vez. */
function estadoPico(p, ahora) {
  if (!p) return { listo: null, texto: 'sin dato' }
  if (p.listo) return { listo: true, texto: 'lista' }
  const t = Date.parse(p.termina || '')
  if (!Number.isFinite(t)) return { listo: false, texto: 'en cooldown' }
  const min = Math.ceil((t - ahora) / 60000)
  if (min <= 0) return { listo: true, texto: 'lista' }
  return { listo: false, texto: min >= 60 ? `en ${Math.floor(min / 60)} h ${min % 60} min` : `en ${min} min` }
}

function EstadoPicos({ picos }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="grid grid-cols-3 gap-2">
      {PICOS.map(([k, nombre]) => {
        const e = estadoPico(picos?.[k], ahora)
        return (
          <div key={k} className={`flex flex-col gap-0.5 rounded-xl border px-3 py-2 ${e.listo ? 'border-success/50 bg-success-soft' : 'border-line bg-bg'}`}>
            <span className="text-xs font-semibold">{nombre}</span>
            <span className={`font-num text-[11px] ${e.listo ? 'text-success' : 'text-ink-3'}`}>{e.texto}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function Picos({ d, busy, stale, onCalc, picos, focus, onFocus }) {
  return (
    <>
      <EstadoPicos picos={picos} />
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        <div className="flex items-baseline gap-2">
          <span className="text-[15px] font-semibold">Dónde picar</span>
          {d?.celdas && <span className="text-xs text-ink-3">top {d.celdas.length}</span>}
        </div>
        <button
          type="button"
          onClick={onCalc}
          disabled={busy}
          className="flex h-8 items-center gap-1.5 rounded-[10px] border border-line bg-surface-2 px-3 text-xs font-medium hover:brightness-125 disabled:opacity-60"
        >
          {busy ? <Spinner size={13} /> : <RefreshCw size={13} />}
          {stale ? 'Recalcular (el tablero cambió)' : 'Recalcular'}
        </button>
      </div>
      {!d ? (
        busy ? (
          <div className={`${card} flex items-center justify-center gap-2 px-4 py-6 text-[13px] text-ink-2`}>
            <Spinner /> Calculando…
          </div>
        ) : (
          <Empty icon={Pickaxe} title="Sin sugerencias todavía" text="Se calculan al abrir esta pestaña." />
        )
      ) : !d.celdas?.length ? (
        <div className={`${card} px-4 py-6 text-center text-[13px] text-ink-2`}>No hay ventanas cerca del umbral: no hace falta explorar.</div>
      ) : (
        <>
          <span className="px-0.5 text-[11px] leading-relaxed text-ink-3">
            Ordenado por cuánto afina el SP esperado de las ventanas de alrededor. «±» = la ventana a la que más le baja la duda. Neto = lo que paga
            el pico menos lo que deja de cobrar la dinamita si la celda está en el plan. Todo es estimación. Toca una fila para verla en el mapa.
          </span>
          <div className="flex flex-col">
            <div className="grid grid-cols-[22px_1fr_84px_38px_34px_34px_34px] items-center gap-x-2 border-b border-line px-3 pb-1.5 text-[10px] text-ink-3">
              <span />
              <span>Celda</span>
              <span className="text-right">± ventana</span>
              <span className="text-right">Mina</span>
              <span className="text-right">Mad.</span>
              <span className="text-right">Hie.</span>
              <span className="text-right">Dia.</span>
            </div>
            {d.celdas.map((c, i) => {
              const on = focus?.r === c.fila - 1 && focus?.c === c.col - 1
              return (
                <button
                  key={`${c.fila},${c.col}`}
                  type="button"
                  onClick={() => onFocus(c)}
                  aria-pressed={on}
                  className={`grid grid-cols-[22px_1fr_84px_38px_34px_34px_34px] items-center gap-x-2 rounded-xl border px-3 py-2 text-left ${on ? 'border-model bg-model-soft' : 'border-transparent hover:bg-surface-2/60'}`}
                >
                  <span className={`flex size-[18px] items-center justify-center rounded-full font-num text-[10px] ${on ? 'bg-model text-model-ink' : 'text-ink-3'}`}>{i + 1}</span>
                  <span className="truncate text-[13px]">
                    {rcText(c.fila, c.col)}
                    {c.en_plan && <span className="pl-1.5 text-[10px] text-ink-3">en plan</span>}
                  </span>
                  <span className="text-right font-num text-xs">
                    {c.ventana ? (
                      <>
                        <span className="text-ink-3">±{c.ventana.antes}</span> → <span className="font-semibold">±{c.ventana.despues}</span>
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                  <span className="text-right font-num text-xs text-ink-2">{pct(c.p_mina)}</span>
                  {PICOS.map(([k]) => (
                    <span key={k} className={`text-right font-num text-xs ${c.neto?.[k] >= 0 ? 'text-success' : 'text-danger'}`}>
                      {sg(c.neto?.[k])}
                    </span>
                  ))}
                </button>
              )
            })}
          </div>
          <span className="px-0.5 font-num text-[10px] text-ink-3">
            {d.candidatas} celdas revisadas · {d.ventanas} ventanas · {Number(d.muestras).toLocaleString('es')} muestras · {d.segundos} s · chance de mina SP {pct(d.q_sp)}
          </span>
        </>
      )}
    </>
  )
}
