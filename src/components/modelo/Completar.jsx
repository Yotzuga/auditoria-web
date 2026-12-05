import { Check, ListChecks } from 'lucide-react'
import { card } from './ui'

/**
 * Con todas las minas marcadas, los "#" y "–" que siguen sin revelar ya tienen número: lo calcula con las minas de alrededor.
 * Se muestra solo cuando hay algo que completar.
 */
export default function Completar({ completar }) {
  if (!completar || completar.count === 0) return null
  const { count, run, completo } = completar
  return (
    <div className={`${card} flex items-center justify-between gap-3 px-4 py-3.5`}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success-soft">
          <ListChecks size={16} className="text-success" />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm font-semibold">{completo ? 'Completar números' : 'Ceros fijos'}</span>
          <span className="text-xs leading-snug text-ink-2">
            {completo
              ? `Ya están todas las minas: ${count} ${count === 1 ? 'casilla' : 'casillas'} con # o – ${count === 1 ? 'recibe' : 'reciben'} su número.`
              : `${count} ${count === 1 ? '– rojo no tiene' : '– rojos no tienen'} ninguna mina posible alrededor: ${count === 1 ? 'es un cero fijo' : 'son ceros fijos'} (– blanco).`}{' '}
            Se deshace con un solo Ctrl Z.
          </span>
        </div>
      </div>
      <button type="button" onClick={run} className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-[#1A1305] hover:brightness-110">
        <Check size={14} />
        {completo ? 'Completar' : 'Pasar a blanco'}
      </button>
    </div>
  )
}
