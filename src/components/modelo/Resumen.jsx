import { ChartColumn, RefreshCw } from 'lucide-react'
import { Empty, Spinner, card } from './ui'

const sp = (v) => (v == null ? '—' : Math.round(v))
const neto = (v) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v)}`)
const tone = (v) => (v == null ? '' : v >= 0 ? 'text-success' : 'text-danger')

function Kpi({ label, value, cls = '' }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={`font-num text-[17px] font-medium ${cls}`}>{value}</span>
      <span className="text-xs text-ink-3">{label}</span>
    </div>
  )
}

/** Tabla simple: primera columna = etiqueta; luego Disp., Prom., Neto y ≥100. `resalta` marca la fila del mapa abierto. */
function Tabla({ titulo, filas, resalta }) {
  if (!filas?.length) return null
  return (
    <div className={`${card} flex flex-col gap-2 p-4`}>
      <span className="text-sm font-semibold">{titulo}</span>
      <div className="grid grid-cols-[1fr_38px_42px_58px_36px] items-center gap-x-2 border-b border-line pb-1.5 text-[10px] text-ink-3">
        <span />
        <span className="text-right">Disp.</span>
        <span className="text-right">Prom.</span>
        <span className="text-right">Neto</span>
        <span className="text-right">≥100</span>
      </div>
      {filas.map((f) => (
        <div key={f.etiqueta} className={`grid grid-cols-[1fr_38px_42px_58px_36px] items-center gap-x-2 rounded-md px-1 py-0.5 text-[13px] ${resalta?.(f) ? 'bg-model-soft' : ''}`}>
          <span className="truncate">{f.etiqueta}</span>
          <span className="text-right font-num text-xs text-ink-2">{f.disparos}</span>
          <span className="text-right font-num text-xs">{sp(f.promedio_sp)}</span>
          <span className={`text-right font-num text-xs font-semibold ${tone(f.neto_sp)}`}>{neto(f.neto_sp)}</span>
          <span className="text-right font-num text-xs text-ink-2">{f.sobre_100}</span>
        </div>
      ))}
    </div>
  )
}

/** Pestaña «Resumen»: cómo van todos tus disparos (general, por tramo dentro del mapa, por mapa y por día). */
export default function Resumen({ d, busy, onReload, mapaNombre }) {
  if (!d) {
    return busy ? (
      <div className="flex items-center gap-2.5 py-6 text-[13px] text-ink-2">
        <Spinner /> Cargando el resumen…
      </div>
    ) : (
      <Empty icon={ChartColumn} title="Sin resumen todavía" text="Aparece cuando el motor tenga disparos registrados.">
        <button type="button" onClick={onReload} className="mt-1 flex h-10 items-center rounded-[10px] border border-line bg-surface-2 px-4 text-[13px] font-medium hover:brightness-125">
          Reintentar
        </button>
      </Empty>
    )
  }
  const g = d.general || {}
  const tramos = (d.por_tramo || []).map((t) => ({ ...t, etiqueta: `Disparos ${t.desde}–${t.hasta}` }))
  const mapas = (d.por_mapa || []).map((m) => ({ ...m, etiqueta: m.nombre || `Mapa ${m.clave}` }))
  const fechas = (d.por_fecha || []).map((f) => ({ ...f, etiqueta: f.fecha || 'Sin fecha' }))
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-0.5">
        <span className="text-[15px] font-semibold">Todos tus disparos</span>
        <button type="button" onClick={onReload} disabled={busy} className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 text-xs font-medium hover:brightness-125 disabled:opacity-60">
          {busy ? <Spinner size={13} /> : <RefreshCw size={13} />}
          Actualizar
        </button>
      </div>
      <div className={`${card} grid grid-cols-3 gap-x-3 gap-y-4 p-4`}>
        <Kpi label="Disparos" value={g.disparos ?? '—'} />
        <Kpi label="SP promedio" value={g.promedio_sp != null ? Number(g.promedio_sp).toFixed(1) : '—'} />
        <Kpi label="Neto" value={`${neto(g.neto_sp)} SP`} cls={tone(g.neto_sp)} />
        <Kpi label="Mínimo" value={g.minimo_sp != null ? `${g.minimo_sp} SP` : '—'} />
        <Kpi label="Máximo" value={g.maximo_sp != null ? `${g.maximo_sp} SP` : '—'} />
        <Kpi label="Llegaron a 100" value={g.sobre_100 ?? '—'} />
      </div>
      <Tabla titulo="Por orden dentro del mapa (de 5 en 5)" filas={tramos} />
      <p className="px-0.5 text-[11px] leading-snug text-ink-3">Los primeros disparos de cada mapa suelen rendir más: a medida que se abre el tablero quedan menos casillas nuevas.</p>
      <Tabla titulo="Por mapa" filas={mapas} resalta={(f) => mapaNombre && f.nombre === mapaNombre} />
      <Tabla titulo="Por día" filas={fechas} />
    </>
  )
}
