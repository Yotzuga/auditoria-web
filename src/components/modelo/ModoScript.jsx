import { Check, CircleAlert, RefreshCw, Terminal, Undo2 } from 'lucide-react'
import { hhmm } from '../../lib/modelo'
import { Spinner } from './ui'

// Piezas visuales del «Modo script» (el script del juego manda las dinamitas; aquí se revisan y se aprueban).

/** Interruptor de la cabecera del panel Modelo. */
export function ModoScriptToggle({ on, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      title="Recibe las dinamitas que disparas en el juego (necesita el script instalado)"
      className={`flex h-9 shrink-0 items-center gap-2 rounded-[10px] border px-3 text-[13px] font-medium hover:brightness-125 ${
        on ? 'border-accent-mid bg-accent-soft/40 text-ink' : 'border-line bg-surface-2 text-ink-2'
      }`}
    >
      <Terminal size={14} className={on ? 'text-accent' : ''} />
      Modo script
      <span className={`relative h-[18px] w-8 rounded-full ${on ? 'bg-accent' : 'bg-line'}`}>
        <span className={`absolute top-[2px] size-[14px] rounded-full bg-bg transition-all ${on ? 'left-[16px]' : 'left-[2px]'}`} />
      </span>
    </button>
  )
}

/** Fila de estado bajo el título: esperando / conectado / mapa distinto. No sale si el modo está apagado. */
export function EstadoScript({ on, script, estado, nombre, recibidos, ultima }) {
  if (!on) return null
  const sinSenal = !script?.conectado || estado === 'ninguno'
  const tono = sinSenal || estado === 'sin-vincular' ? 'border-accent-mid bg-accent-soft/40 text-accent' : estado === 'ok' ? 'border-success/50 bg-success-soft text-success' : 'border-danger/50 bg-danger/10 text-danger'
  const texto = sinSenal ? 'Esperando al script del juego' : estado === 'ok' ? `Script conectado · ${nombre}` : estado === 'sin-vincular' ? 'Mapa del juego sin vincular' : 'Mapa distinto al del juego'
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={`flex items-center gap-2 rounded-full border px-3 py-1 font-num text-[11px] ${tono}`}>
        <span className={`size-[6px] rounded-full bg-current ${sinSenal ? 'animate-pulse' : ''}`} />
        {texto}
      </span>
      {recibidos > 0 && (
        <span className="truncate font-num text-[11px] text-ink-3">
          {recibidos} {recibidos === 1 ? 'disparo recibido' : 'disparos recibidos'}
          {ultima ? ` · ${hhmm(ultima)}` : ''}
        </span>
      )}
    </div>
  )
}

const dims = (f, c) => `${f}×${c}`

/** El juego tiene un mapa del mismo tamaño que el abierto, pero nadie lo vinculó: un clic y queda declarado (Auditoría manda el nombre). */
export function VincularMapa({ juego, map, esperando, busy, onVincular }) {
  const sinNombre = !String(map.name ?? '').trim()
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-accent-mid bg-accent-soft/30 p-3.5">
      <div className="flex items-start gap-2.5">
        <Terminal size={18} className="mt-0.5 shrink-0 text-accent" />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] font-semibold">Mapa nuevo en el juego</span>
          <span className="font-num text-xs leading-relaxed text-ink-2">
            {dims(juego.filas, juego.cols)} · {juego.minas} minas, igual que {map.name || 'el mapa abierto'}
          </span>
          <span className="text-[11px] text-ink-3">
            {sinNombre
              ? 'Ponle un nombre (Mp##) a este mapa en Auditoría para poder vincularlo.'
              : `Confirma que es el mismo y se dibujarán sus dinamitas${esperando ? ` (${esperando} esperando)` : ''}. Solo se pide una vez por mapa.`}
          </span>
        </div>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onVincular}
          disabled={busy || sinNombre}
          className="flex h-10 items-center gap-2 rounded-[10px] bg-accent px-4 text-[13px] font-semibold text-[#1A1305] hover:brightness-110 disabled:opacity-50"
        >
          {busy ? <Spinner size={14} /> : <Check size={15} />}
          Vincular con {map.name || '…'}
        </button>
      </div>
    </div>
  )
}

/** El mapa del juego no es el de Auditoría: no se dibuja nada hasta que coincidan. */
export function MapaDistinto({ juego, map, ajenos, onRetry, onIgnore, onVincular, busy }) {
  const mismoTamano = juego.filas === map.rows && juego.cols === map.cols && juego.minas === map.mines
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-danger/50 bg-danger/[0.07] p-3.5">
      <div className="flex items-start gap-2.5">
        <CircleAlert size={18} className="mt-0.5 shrink-0 text-danger" />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] font-semibold">El mapa del juego no coincide con {map.name}</span>
          <span className="font-num text-xs leading-relaxed text-ink-2">
            Juego: {dims(juego.filas, juego.cols)} · {juego.minas} minas{juego.nombre ? ` · vinculado a ${juego.nombre}` : ''} — Auditoría: {dims(map.rows, map.cols)} · {map.mines} minas
          </span>
          <span className="text-[11px] text-ink-3">No se dibuja nada hasta que coincidan: abre en Auditoría el mapa que tienes en el juego.</span>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {mismoTamano && juego.nombre && (
          <button type="button" onClick={onVincular} disabled={busy} className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface-2 px-3 text-xs font-medium hover:brightness-125 disabled:opacity-50">
            Vincular con {map.name} en su lugar
          </button>
        )}
        {ajenos > 0 && (
          <button type="button" onClick={onIgnore} className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface-2 px-3 text-xs font-medium hover:brightness-125">
            Ignorar este envío
          </button>
        )}
        <button type="button" onClick={onRetry} className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface-2 px-3 text-xs font-medium hover:brightness-125">
          <RefreshCw size={13} /> Reintentar
        </button>
      </div>
    </div>
  )
}

/** Banda de vista previa: hay disparos del juego dibujados en el tablero esperando tu aprobación. */
export function BandaVistaPrevia({ n }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-accent-mid bg-accent-soft/30 px-3.5 py-3">
      <span className="mt-px flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft">
        <Terminal size={14} className="text-accent" />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-semibold">{n === 1 ? '1 disparo nuevo del juego' : `${n} disparos nuevos del juego`}</span>
        <span className="text-xs leading-snug text-ink-2">Revísalos en el tablero antes de aprobar. Las correcciones (–, #, O) las haces tú.</span>
      </div>
    </div>
  )
}

/** Barra de aprobación: resumen de lo que se guardará, Rechazar y Aprobar jugada. */
export function BarraAprobar({ resumen, busy, bloqueo, onAprobar, onRechazar }) {
  const { ejecutados, extra, sinDisparar } = resumen
  const partes = []
  if (ejecutados) partes.push(`${ejecutados} ${ejecutados === 1 ? 'ejecutado' : 'ejecutados'}`)
  if (extra) partes.push(`${extra} extra`)
  if (sinDisparar) partes.push(`${sinDisparar} del plan sin disparar`)
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-0.5 px-1 text-center">
        <span className="font-num text-[12px] font-medium text-ink">{partes.join(' · ') || 'Sin cambios en el plan'}</span>
        {sinDisparar > 0 && (
          <span className="text-[11px] text-ink-3">
            {sinDisparar === 1 ? 'El que no disparaste se guardará' : `Los ${sinDisparar} que no disparaste se guardarán`} como «No disparado»
          </span>
        )}
        {bloqueo && <span className="text-[11px] text-accent">{bloqueo}</span>}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onRechazar}
          disabled={busy}
          className="flex h-[52px] shrink-0 items-center justify-center gap-2 rounded-[14px] border border-danger/50 bg-surface-2 px-4 text-[14px] font-medium text-danger hover:brightness-125 disabled:opacity-50"
        >
          <Undo2 size={16} /> Rechazar
        </button>
        <button
          type="button"
          onClick={onAprobar}
          disabled={busy || !!bloqueo}
          className="flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2.5 rounded-[14px] bg-accent text-[15px] font-semibold text-[#1A1305] hover:brightness-110 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-3 disabled:hover:brightness-100"
        >
          {busy ? <Spinner size={17} /> : <Check size={17} />}
          Aprobar jugada
          <span className="rounded-md bg-black/15 px-1.5 py-[2px] font-num text-[10px] font-medium">Ctrl ↵</span>
        </button>
      </div>
    </div>
  )
}
