import { RotateCcw, ShieldCheck, TriangleAlert } from 'lucide-react'
import { num } from '../services/api'
import type { Activity, Prediction } from '../types'

const ADVICE: Record<string, [string, string]> = {
  run: ['Exercise indoors, or pick another day.', 'Fine to exercise outside.'],
  school: ['Give your child a fine-dust mask.', 'Go as usual.'],
  window: ['Keep windows shut. Run an air purifier if you have one.', 'Open up and let air in.'],
}

interface Props {
  now: Prediction
  activities: Activity[]
  onBack: () => void
  onReset: () => void
}

export function SuggestionScreen({ now, activities, onBack, onReset }: Props) {
  const chosen = activities.filter((a) => a.on)
  const when = now.last.endsWith('20:00') ? 'Tomorrow' : 'Next 24 hours'
  return (
    <div className="flex flex-col min-h-full space-y-3.5">
      <h2 className="text-2xl font-bold tracking-tight text-slate-900 pt-1">Suggestion</h2>
      <div className={`p-4 rounded-3xl border ${
        now.warn
          ? 'bg-gradient-to-br from-amber-100/70 via-amber-50/90 to-yellow-100/60 border-amber-200/90 text-amber-800'
          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
      }`}>
        <p className="text-sm font-semibold">{when}, average</p>
        <p className="text-4xl font-extrabold tracking-tight tabular-nums">{num(now.mean)} µg/m³</p>
        <p className="mt-1 text-sm font-semibold">{now.warn ? 'Likely dusty' : 'Likely low dust'}</p>
      </div>
      <ul className="space-y-2.5">
        {chosen.map((a) => (
          <li key={a.id} className="p-3.5 rounded-2xl border border-slate-200 flex items-start gap-3">
            {now.warn ? <TriangleAlert className="w-5 h-5 text-amber-600 shrink-0" /> : <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />}
            <div>
              <p className="text-sm font-bold text-slate-900">{a.name}</p>
              <p className="text-sm text-slate-600">{ADVICE[a.id][now.warn ? 0 : 1]}</p>
            </div>
          </li>
        ))}
        {chosen.length === 0 && <li className="text-sm text-slate-600">You have not picked any plans in Setup.</li>}
      </ul>
      <p className="text-xs text-slate-500">The model sometimes misses dusty days or raises false alarms. See Accuracy in the menu.</p>
      <div className="mt-auto flex items-center justify-between">
        <button onClick={onBack} className="min-h-11 text-sm text-slate-600 font-medium cursor-pointer">← Back to forecast</button>
        <button onClick={onReset} className="min-h-11 text-sm text-blue-600 font-semibold flex items-center gap-1 cursor-pointer">
          <RotateCcw className="w-3.5 h-3.5" /> Change setup
        </button>
      </div>
    </div>
  )
}
