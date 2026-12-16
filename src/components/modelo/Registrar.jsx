import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, Ban, Camera, CircleAlert, CircleCheck, CircleDashed, CircleDot, CircleMinus, CircleX, CopyCheck, History, Info, Pencil,
  Plus, ScanSearch, TriangleAlert, Undo2, X,
} from 'lucide-react'
import { SP_MAX, hhmm, spNum } from '../../lib/modelo'
import { rcText } from './ui'
import { formula } from './Pago'
import { claveRC, porRC } from '../../lib/juego'

// Registro de disparos: vive dentro de la pestaña «Plan» (filas con su SP real, detectados en el mapa y disparos manuales).

export const emptyReg = () => ({ sp: {}, skip: {}, extra: [], seen: {}, results: {}, summary: null, error: null, nextId: 1, auto: {} })

/** Modo script: deja la hoja como estaba antes de recibir los disparos del juego (al rechazarlos): quita el SP que se rellenó solo y los extra del juego. */
export const limpiarJuego = (r) => {
  const sp = { ...r.sp }
  for (const k of Object.keys(r.auto || {})) if (!(r.results[k]?.guardado || r.results[k]?.duplicado)) delete sp[k]
  return { ...r, sp, auto: {}, extra: r.extra.filter((e) => !e.juego || r.results[`e${e.id}`]?.guardado) }
}

export const keyP = (w) => `p${w.fila},${w.col}`
export const keyD = (d) => `d${d.foto}|${d.fila},${d.col}`
const hayTexto = (s) => String(s ?? '').trim() !== ''
const RANGO = `SP fuera de rango: revisa el número (0–${SP_MAX}).`

function SpBox({ value, onChange, disabled, warn, bad, onFocus, game }) {
  return (
    <label
      className={`flex h-9 w-[72px] shrink-0 items-center justify-end gap-1 rounded-[10px] border bg-bg px-2.5 ${
        game ? 'border-success/60' : disabled ? 'border-line opacity-45' : bad ? 'border-danger' : warn ? 'border-accent' : 'border-line focus-within:border-accent-mid'
      }`}
    >
      <input
        data-sp
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onFocus={onFocus}
        disabled={disabled}
        inputMode="numeric"
        placeholder="—"
        aria-label="SP real"
        className="w-full min-w-0 bg-transparent text-right font-num text-[14px] font-semibold outline-none placeholder:text-ink-3"
      />
      <span className="font-num text-[10px] text-ink-3">SP</span>
    </label>
  )
}

function StateIcon({ kind }) {
  const p = { size: 20, strokeWidth: 1.75 }
  switch (kind) {
    case 'saved': return <CircleCheck {...p} className="text-success" />
    case 'dup': return <CopyCheck {...p} className="text-ink-2" />
    case 'warn': return <TriangleAlert {...p} className="text-accent" />
    case 'skip': return <CircleMinus {...p} className="text-ink-3" />
    case 'ready': return <CircleDot {...p} className="text-model" />
    case 'noS': return <CircleCheck {...p} className="text-ink-2" />
    case 'bad': return <CircleX {...p} className="text-danger" />
    default: return <CircleDashed {...p} className="text-ink-3" />
  }
}

const Tag = ({ children, tone = '' }) => (
  <span className={`rounded-md px-2 py-[3px] font-num text-[10px] ${tone || 'bg-surface-2 text-ink-2'}`}>{children}</span>
)

function Chips({ r }) {
  if (!r || r.sin_actualizar?.length) return null
  const diff = r.sp_esperado != null ? r.sp - r.sp_esperado : null
  return (
    <div className="flex flex-wrap gap-1.5 pt-1.5">
      <Tag>S {r.S}</Tag>
      <Tag>{r.casillas_nuevas} casillas nuevas</Tag>
      {r.minas_nuevas > 0 && <Tag>{r.minas_nuevas} {r.minas_nuevas === 1 ? 'mina' : 'minas'}</Tag>}
      {diff != null ? (
        <Tag tone={diff >= 0 ? 'bg-success-soft text-success' : 'bg-danger/15 text-danger'}>
          {diff >= 0 ? '+' : '−'}{Math.abs(Math.round(diff))} vs esperado
        </Tag>
      ) : (
        <Tag>sin plan guardado</Tag>
      )}
    </div>
  )
}

function Warn({ r, onGo }) {
  const list = r.sin_actualizar || []
  const names = list.map((c) => rcText(c.fila, c.col))
  const first = list[0]
  return (
    <div className="flex flex-col gap-1.5 pt-1.5 text-xs leading-snug text-accent">
      <span className="flex items-start gap-1.5">
        <TriangleAlert size={13} className="mt-px shrink-0" />
        <span>
          {list.length} {list.length === 1 ? 'casilla nueva sin número' : 'casillas nuevas sin número'}: {names.slice(0, 4).join(', ')}
          {names.length > 4 ? '…' : ''}. Actualízalas en el tablero y vuelve a guardar.
        </span>
      </span>
      {first && (
        <button type="button" onClick={() => onGo({ r: first.fila - 1, c: first.col - 1 })} className="flex w-fit items-center gap-1 pl-5 font-semibold hover:underline">
          Ir a {rcText(first.fila, first.col)} <ArrowRight size={12} />
        </button>
      )}
    </div>
  )
}

function kindOf(res, sp, skipped, invalid) {
  if (skipped) return 'skip'
  if (res) {
    if (res.sin_actualizar?.length) return 'warn'
    if (res.duplicado) return 'dup'
    if (res.guardado) return res.sirve_para_modelo ? 'saved' : 'noS'
    return 'bad'
  }
  if (invalid) return 'bad'
  return sp != null ? 'ready' : 'idle'
}

const iconBtn = 'flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-ink-3 hover:text-ink'

/** Una fila del plan: Fila · Col, SP esperado, casilla del SP real, «No disparé» (solo icono) y estado. */
export function PlanRow({ w, i, reg, setReg, onGo, on, onPick, juego }) {
  const k = keyP(w)
  const skipped = !!reg.skip[k]
  const res = reg.results[k]
  const txt = reg.sp[k]
  const sp = spNum(txt)
  const invalid = !skipped && !res && hayTexto(txt) && sp == null
  const kind = kindOf(res, sp, skipped, invalid)
  const fromGame = !!juego && !res && !skipped // llegó del script del juego: el SP viene de ahí
  const locked = skipped || fromGame || kind === 'saved' || kind === 'dup' || kind === 'noS'
  const num = kind === 'saved' ? 'bg-success text-[#052e16]' : kind === 'warn' ? 'bg-accent text-[#1A1305]' : skipped ? 'bg-model-strong text-ink-3' : on ? 'bg-model text-model-ink' : 'bg-model-strong text-model'
  const nota =
    skipped ? `No disparado · esperado ${Math.round(w.sp_esperado)} SP`
    : res?.guardado ? `Guardado · esperado ${Math.round(w.sp_esperado)} SP`
    : res?.duplicado ? `Ya registrado · esperado ${Math.round(w.sp_esperado)} SP`
    : kind === 'warn' ? `No se guardó · esperado ${Math.round(w.sp_esperado)} SP`
    : fromGame ? `Ejecutado en el juego · esperado ${Math.round(w.sp_esperado)} SP`
    : null
  return (
    <div className={`flex flex-col rounded-xl border px-2.5 py-1.5 ${fromGame ? 'border-success/50 bg-success-soft/40' : kind === 'warn' ? 'border-accent-mid bg-accent-soft/25' : kind === 'bad' && invalid ? 'border-danger/50' : on ? 'border-model bg-model-soft' : 'border-transparent hover:bg-surface-2/60'}`}>
      <div className="flex items-center gap-2.5">
        <span className={`flex size-[22px] shrink-0 items-center justify-center rounded-full font-num text-[11px] font-semibold ${num}`}>{i + 1}</span>
        <button type="button" onClick={() => onPick(w)} aria-pressed={on} className={`flex min-w-0 flex-1 flex-col gap-0.5 text-left ${skipped ? 'opacity-50' : ''}`}>
          <span className="truncate text-[13px] font-medium">{rcText(w.fila, w.col)}</span>
          {nota && <span className="truncate text-[11px] text-ink-3">{nota}</span>}
        </button>
        <span className={`w-11 shrink-0 text-right font-num text-base font-semibold ${skipped ? 'opacity-50' : ''}`}>{Math.round(w.sp_esperado)}</span>
        <SpBox
          value={txt}
          disabled={locked}
          warn={kind === 'warn'}
          bad={invalid}
          game={fromGame}
          onFocus={() => onPick(w)}
          onChange={(v) => setReg((r) => ({ ...r, sp: { ...r.sp, [k]: v }, results: { ...r.results, [k]: kind === 'warn' ? undefined : r.results[k] } }))}
        />
        {skipped ? (
          <button type="button" title="Deshacer" aria-label="Deshacer" onClick={() => setReg((r) => ({ ...r, skip: { ...r.skip, [k]: false } }))} className={`${iconBtn} text-accent`}>
            <Undo2 size={14} />
          </button>
        ) : !locked ? (
          <button type="button" title="No disparé" aria-label="No disparé" onClick={() => setReg((r) => ({ ...r, skip: { ...r.skip, [k]: true } }))} className={iconBtn}>
            <Ban size={14} />
          </button>
        ) : (
          <span className="size-8 shrink-0" />
        )}
        <StateIcon kind={kind} />
      </div>
      {invalid && <p className="flex items-center gap-1.5 pl-[32px] pt-1 text-[11px] text-danger"><CircleAlert size={12} className="shrink-0" />{RANGO}</p>}
      {res && (kind === 'warn' ? <div className="pl-[32px]"><Warn r={res} onGo={onGo} /></div> : <div className="pl-[32px]"><Chips r={res} /></div>)}
    </div>
  )
}

function DetectedRow({ d, n, reg, setReg, onGo, onPick, juego }) {
  const k = keyD(d)
  const res = reg.results[k]
  const txt = reg.sp[k]
  const sp = spNum(txt)
  const invalid = !res && hayTexto(txt) && sp == null
  const kind = kindOf(res, sp, false, invalid)
  const fromGame = !!juego && !res
  const locked = fromGame || kind === 'saved' || kind === 'dup' || kind === 'noS'
  const sZero = d.S === 0
  return (
    <div className={`flex flex-col rounded-xl border px-2.5 py-1.5 ${kind === 'warn' ? 'border-accent-mid bg-accent-soft/25' : 'border-model/30 bg-model-soft'}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full border border-model font-num text-[9px] font-semibold text-model">D{n}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="whitespace-nowrap text-[13px] font-medium">{rcText(d.fila, d.col)}</span>
            <span className="rounded-md bg-model-strong px-1.5 py-[2px] text-[10px] font-medium text-model">{juego ? 'Extra · del juego' : 'Detectado'}</span>
          </div>
          <span className="text-[11px] text-ink-3">
            S {d.S} · {d.casillas_nuevas} casillas nuevas{d.minas_nuevas ? ` · ${d.minas_nuevas} ${d.minas_nuevas === 1 ? 'mina' : 'minas'}` : ''}
          </span>
        </div>
        <SpBox
          value={txt}
          disabled={locked}
          warn={kind === 'warn'}
          bad={invalid}
          game={fromGame}
          onFocus={() => onPick({ fila: d.fila, col: d.col, ventana: d.ventana })}
          onChange={(v) => setReg((r) => ({ ...r, sp: { ...r.sp, [k]: v }, results: { ...r.results, [k]: kind === 'warn' ? undefined : r.results[k] } }))}
        />
        <StateIcon kind={kind} />
      </div>
      {invalid && <p className="flex items-center gap-1.5 pl-[32px] pt-1 text-[11px] text-danger"><CircleAlert size={12} className="shrink-0" />{RANGO}</p>}
      {res && (kind === 'warn' ? <div className="pl-[32px]"><Warn r={res} onGo={onGo} /></div> : null)}
      {res?.solapado_con?.length > 0 && (
        <p className="flex items-start gap-1.5 pl-[32px] pt-1.5 text-xs text-ink-3">
          <Info size={13} className="mt-px shrink-0" />
          Ventana solapada con {res.solapado_con.map((c) => rcText(c.fila, c.col)).join(', ')}: se guarda, pero no ajusta el modelo.
        </p>
      )}
      {!res?.solapado_con?.length && (sZero || (res && !res.sirve_para_modelo && res.guardado)) && (
        <p className="flex items-start gap-1.5 pl-[32px] pt-1.5 text-xs text-ink-3">
          <Info size={13} className="mt-px shrink-0" />
          S = 0: se guarda, pero no ajusta el modelo.
        </p>
      )}
    </div>
  )
}

function ExtraRow({ x, reg, setReg }) {
  const k = `e${x.id}`
  const res = reg.results[k]
  const sp = spNum(x.sp)
  const invalid = !res && hayTexto(x.sp) && sp == null
  const kind = kindOf(res, sp, false, invalid)
  const locked = kind === 'saved' || kind === 'dup' || kind === 'noS'
  return (
    <div className="flex flex-col rounded-xl border border-line bg-bg px-2.5 py-1.5">
      <div className="flex items-center gap-2.5">
        <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-surface-2"><Pencil size={11} className="text-ink-2" /></span>
        <span className="flex min-w-0 flex-1 items-center gap-2"><span className="truncate text-[13px] font-medium">{rcText(x.fila, x.col)}</span>{x.juego && <span className="rounded-md bg-accent-soft px-1.5 py-[2px] text-[10px] font-medium text-accent">Extra · del juego</span>}</span>
        <SpBox
          value={x.sp}
          disabled={locked}
          bad={invalid}
          onChange={(v) => setReg((r) => ({ ...r, extra: r.extra.map((e) => (e.id === x.id ? { ...e, sp: v } : e)), results: { ...r.results, [k]: undefined } }))}
        />
        {locked ? (
          <>
            <span className="size-8 shrink-0" />
            <StateIcon kind={kind} />
          </>
        ) : (
          <>
            <button type="button" title="Quitar" aria-label="Quitar" onClick={() => setReg((r) => ({ ...r, extra: r.extra.filter((e) => e.id !== x.id) }))} className={iconBtn}>
              <X size={14} />
            </button>
            <StateIcon kind={kind} />
          </>
        )}
      </div>
      {invalid && <p className="flex items-center gap-1.5 pl-[32px] pt-1 text-[11px] text-danger"><CircleAlert size={12} className="shrink-0" />{RANGO}</p>}
      {res?.duplicado && <p className="flex items-center gap-1.5 pl-[32px] pt-1.5 text-xs text-ink-3"><Info size={13} />{rcText(res.fila, res.col)}: ya registrado.</p>}
      {res && kind === 'warn' && <div className="pl-[32px]"><Warn r={res} onGo={() => {}} /></div>}
      {res?.guardado && <div className="pl-[32px]"><Chips r={res} /></div>}
    </div>
  )
}

/** Lo que se va a guardar y el guardado en sí. Se usa desde la pestaña «Plan». */
export function useRegistro({ plan, retro, reg, setReg, saveShots, afterSave, board, juegoShots, retroFresh }) {
  const [saving, setSaving] = useState(false)
  const detected = retro?.retroalimentacion?.sin_registrar
  const fotos = retro?.retroalimentacion?.sin_registrar?.reduce((m, d) => ({ ...m, [d.foto]: d.foto_guardada }), {}) || {}

  // lo detectado se recuerda aunque deje de aparecer después de guardarlo (así se ve su resultado)
  useEffect(() => {
    if (!detected?.length) return
    setReg((r) => {
      const seen = { ...r.seen }
      let ch = false
      for (const d of detected) {
        const k = keyD(d)
        if (!seen[k] || seen[k].S !== d.S || seen[k].casillas_nuevas !== d.casillas_nuevas || seen[k].foto_guardada !== d.foto_guardada) {
          seen[k] = d
          ch = true
        }
      }
      return ch ? { ...r, seen } : r
    })
  }, [detected, setReg])

  // Modo script: el SP de cada disparo llega del juego. Se rellena en la fila del plan, en el «detectado» o, si el motor no lo detectó
  // con el tablero ya pintado, como disparo extra. Idempotente: solo cambia el estado si falta algo.
  useEffect(() => {
    if (!juegoShots?.length) return
    const m = porRC(juegoShots)
    setReg((r) => {
      const sp = { ...r.sp }
      const auto = { ...r.auto }
      const skip = { ...r.skip }
      let extra = r.extra
      let nextId = r.nextId
      let ch = false
      const cubiertos = new Set()
      const poner = (k, s) => {
        cubiertos.add(s.id)
        if (r.results[k]?.guardado || r.results[k]?.duplicado) return
        const v = String(s.SP)
        if (sp[k] !== v) { sp[k] = v; ch = true }
        if (!auto[k]) { auto[k] = true; ch = true }
      }
      for (const w of plan) {
        const s = m.get(claveRC(w.fila, w.col))
        if (!s) continue
        if (skip[keyP(w)]) { skip[keyP(w)] = false; ch = true } // lo disparaste después de cerrar el plan: vuelve a contar
        poner(keyP(w), s)
      }
      for (const d of detected || []) {
        if (plan.some((w) => w.fila === d.fila && w.col === d.col)) continue // el motor también lista aquí los del plan: ya van en su fila
        const s = d.foto === 0 ? m.get(claveRC(d.fila, d.col)) : null
        if (s) poner(keyD(d), s)
      }
      if (retroFresh) {
        for (const s of juegoShots) {
          if (cubiertos.has(s.id) || extra.some((e) => e.jid === s.id)) continue
          extra = [...extra, { id: nextId, fila: String(s.fila), col: String(s.col), sp: String(s.SP), juego: true, jid: s.id }]
          nextId++
          ch = true
        }
      }
      return ch ? { ...r, sp, auto, skip, extra, nextId } : r
    })
  }, [juegoShots, plan, detected, retroFresh, setReg, reg.auto, reg.extra])

  const nowKeys = useMemo(() => new Set((detected || []).map(keyD)), [detected])
  const rowsD = Object.values(reg.seen).filter((d) => nowKeys.has(keyD(d)) || reg.results[keyD(d)])
  const groups = [...new Set(rowsD.map((d) => d.foto))].sort((a, b) => a - b)

  // lo que se enviaría
  const pending = []
  const problems = []
  const vistos = new Set() // una ventana puede salir en dos filas (la del plan y «Detectados»): se guarda una sola vez
  const add = (key, fila, col, spText, foto, skip) => {
    if (skip) return
    const rc = `${foto}|${fila},${col}`
    const res = reg.results[key]
    if (res && (res.guardado || res.duplicado)) {
      vistos.add(rc)
      return
    }
    if (!hayTexto(spText)) return
    if (vistos.has(rc)) return
    vistos.add(rc)
    const sp = spNum(spText)
    if (sp == null) return problems.push(`${rcText(fila, col)}: el SP debe ser un número entero entre 0 y ${SP_MAX}.`)
    pending.push({ key, fila, col, sp, foto })
  }
  plan.forEach((w) => add(keyP(w), w.fila, w.col, reg.sp[keyP(w)], 0, reg.skip[keyP(w)]))
  rowsD.forEach((d) => add(keyD(d), d.fila, d.col, reg.sp[keyD(d)], d.foto, false))
  reg.extra.forEach((x) => {
    const f = Number(x.fila)
    const c = Number(x.col)
    if (!(f >= 1 && f <= board.rows && c >= 1 && c <= board.cols)) return problems.push(`Fila ${x.fila} · Col ${x.col} está fuera del tablero (${board.rows}×${board.cols}).`)
    add(`e${x.id}`, f, c, x.sp, 0, false)
  })

  const doSave = async () => {
    if (saving || !pending.length || problems.length) return null
    setSaving(true)
    setReg((r) => ({ ...r, error: null, summary: null }))
    const results = {}
    let last = null
    let error = null
    for (const [foto, items] of groupPending(pending)) {
      const d = await saveShots({
        disparos: items.map((p) => ({ fila: p.fila, col: p.col, sp: p.sp })),
        guardar: true,
        ...(foto > 0 ? { anterior: true, foto } : {}),
      })
      if (!d || d.ok === false) {
        error = d?.error || 'No se pudo hablar con el motor.'
        break
      }
      last = d
      for (const r of d.resultados || []) {
        const it = items.find((p) => p.fila === r.fila && p.col === r.col && p.sp === r.sp)
        if (it) results[it.key] = r
      }
    }
    const all = Object.values(results)
    setReg((r) => ({
      ...r,
      results: { ...r.results, ...results },
      error,
      summary: all.length
        ? {
            guardados: all.filter((x) => x.guardado).length,
            avisos: all.filter((x) => x.sin_actualizar?.length).length,
            dup: all.filter((x) => x.duplicado).length,
            modelo: last?.modelo || null,
          }
        : null,
    }))
    setSaving(false)
    if (all.some((x) => x.guardado)) afterSave?.()
    return { error, results }
  }

  const fotoLabel = (k) => (k === 0 ? `Desde el último cálculo${fotos[0] ? ` · ${hhmm(fotos[0])}` : ''}` : `Foto base de ${fotos[k] ? hhmm(fotos[k]) : `hace ${k} cálculo${k > 1 ? 's' : ''}`}`)
  return {
    saving, doSave, pending, problems, rowsD, groups, fotoLabel,
    anyOld: pending.some((p) => p.foto > 0),
    warnRows: Object.entries(reg.results).filter(([, r]) => r?.sin_actualizar?.length),
  }
}

/** Avisos de arriba: «Guardados…» y «No se pudo guardar». */
export function Banners({ reg, R }) {
  const sum = reg.summary
  return (
    <>
      {sum && (
        <div className="flex items-start gap-3 rounded-xl border border-success/60 bg-success-soft px-3.5 py-3">
          <CircleCheck size={18} className="mt-0.5 shrink-0 text-success" />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[13px] font-semibold">
              {sum.guardados === 1 ? 'Guardado 1 disparo' : `Guardados ${sum.guardados} disparos`}
              {sum.avisos > 0 && ` · ${sum.avisos} con aviso`}
              {sum.dup > 0 && ` · ${sum.dup} ya estaba${sum.dup > 1 ? 'n' : ''}`}
            </span>
            {sum.modelo && <span className="font-num text-[11px] text-ink-2">Modelo actualizado: {formula(sum.modelo)}</span>}
          </div>
        </div>
      )}
      {reg.error && (
        <div className="flex flex-col gap-3 rounded-xl border border-danger/50 bg-danger/[0.07] p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CircleX size={18} className="mt-0.5 shrink-0 text-danger" />
              <div className="flex flex-col gap-0.5">
                <span className="text-[13px] font-semibold">No se pudo guardar</span>
                <span className="text-xs text-ink-2">Lo que escribiste se conserva.</span>
              </div>
            </div>
            <button type="button" onClick={R.doSave} disabled={R.saving || !R.pending.length} className="flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface-2 px-3 text-xs font-medium hover:brightness-125 disabled:opacity-50">
              Reintentar
            </button>
          </div>
          <div className="break-words rounded-lg border border-line bg-bg px-3 py-2.5 font-num text-xs text-danger">{reg.error}</div>
        </div>
      )}
    </>
  )
}

/** «Detectados en el mapa»: ventanas abiertas fuera del plan o antes del último cálculo. */
export function Detectados({ R, reg, setReg, onGo, onPick, juegoMap }) {
  if (!R.rowsD.length) return null
  let dn = 0
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2 text-[15px] font-semibold"><ScanSearch size={16} className="text-model" />Detectados en el mapa</span>
        <p className="text-xs leading-relaxed text-ink-3">Casillas nuevas que no eran del plan. Su S ya está calculado: solo escribe el SP.</p>
      </div>
      {R.groups.map((g) => (
        <div key={g} className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-ink-2">{g === 0 ? <History size={13} /> : <Camera size={13} />}{R.fotoLabel(g)}</span>
          {R.rowsD.filter((d) => d.foto === g).map((d) => <DetectedRow key={keyD(d)} d={d} n={++dn} reg={reg} setReg={setReg} onGo={onGo} onPick={onPick} juego={d.foto === 0 ? juegoMap?.get(claveRC(d.fila, d.col)) : undefined} />)}
        </div>
      ))}
    </div>
  )
}

/** «Añadir disparo (manual)»: fila, columna y SP; lo añadido queda en la lista de abajo. */
export function Manual({ reg, setReg, board }) {
  const [f, setF] = useState({ fila: '', col: '', sp: '' })
  const [err, setErr] = useState(null)
  const campo = 'h-9 w-0 min-w-0 flex-1 rounded-[10px] border border-line bg-bg px-2.5 text-right font-num text-[14px] font-semibold outline-none placeholder:text-ink-3 focus:border-accent-mid'
  const upd = (k, v, n) => {
    setErr(null)
    setF((x) => ({ ...x, [k]: v.replace(/\D/g, '').slice(0, n) }))
  }
  const add = () => {
    const fila = Number(f.fila)
    const col = Number(f.col)
    if (!f.fila || !f.col) return setErr('Añadir disparo: escribe la fila y la columna.')
    if (!(fila >= 1 && fila <= board.rows && col >= 1 && col <= board.cols)) return setErr(`Fila ${f.fila} · Col ${f.col} está fuera del tablero (${board.rows}×${board.cols}).`)
    if (hayTexto(f.sp) && spNum(f.sp) == null) return setErr(RANGO)
    setReg((r) => ({ ...r, extra: [...r.extra, { id: r.nextId, fila: String(fila), col: String(col), sp: f.sp }], nextId: r.nextId + 1 }))
    setF({ fila: '', col: '', sp: '' })
    setErr(null)
  }
  const onKey = (e) => {
    if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      e.stopPropagation()
      add()
    }
  }
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex items-baseline justify-between gap-3 px-0.5">
        <span className="text-[15px] font-semibold">Añadir disparo (manual)</span>
        <span className="text-[11px] text-ink-3">Lo que no está en el plan ni detectado</span>
      </div>
      {reg.extra.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {reg.extra.map((x) => <ExtraRow key={x.id} x={x} reg={reg} setReg={setReg} />)}
        </div>
      )}
      <div className="flex flex-col gap-2 rounded-xl border border-line bg-bg p-2.5" onKeyDown={onKey}>
        <div className="flex items-center gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-1.5"><span className="text-[11px] text-ink-3">Fila</span>
            <input className={campo} value={f.fila} inputMode="numeric" placeholder="—" aria-label="Fila" onChange={(e) => upd('fila', e.target.value, 3)} />
          </label>
          <label className="flex min-w-0 flex-1 items-center gap-1.5"><span className="text-[11px] text-ink-3">Col</span>
            <input className={campo} value={f.col} inputMode="numeric" placeholder="—" aria-label="Columna" onChange={(e) => upd('col', e.target.value, 3)} />
          </label>
          <label className="flex min-w-0 flex-1 items-center gap-1.5"><span className="text-[11px] text-ink-3">SP real</span>
            <input className={campo} value={f.sp} inputMode="numeric" placeholder="—" aria-label="SP real" onChange={(e) => upd('sp', e.target.value, 4)} />
          </label>
          <button type="button" onClick={add} className="flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface-2 px-3 text-xs font-semibold text-accent hover:brightness-125">
            <Plus size={14} /> Añadir
          </button>
        </div>
        {err && <p className="flex items-center gap-1.5 text-xs text-danger"><CircleAlert size={13} className="shrink-0" />{err}</p>}
      </div>
    </div>
  )
}

/** Lo que mandamos al motor, agrupado por foto base: foto 0 es la actual; 1..3 son las anteriores. */
export function groupPending(pending) {
  const m = new Map()
  for (const p of pending) {
    if (!m.has(p.foto)) m.set(p.foto, [])
    m.get(p.foto).push(p)
  }
  return [...m.entries()].sort((a, b) => a[0] - b[0])
}
