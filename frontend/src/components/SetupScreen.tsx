import { ArrowRight, Baby, Bike, MapPin, Radio, Rewind, Sparkles, Wind } from 'lucide-react'
import { fullDate } from '../services/api'
import { MOMENTS } from '../services/presets'
import type { Activity, Demo } from '../types'

interface Props {
  at: string | null
  onSource: (at: string | null) => void
  demo: Demo
  activities: Activity[]
  onToggle: (id: string) => void
  onNext: () => void
  isLoading: boolean
}

const ICONS: Record<string, React.ReactNode> = {
  run: <Bike className="w-5 h-5 text-blue-600" />,
  school: <Baby className="w-5 h-5 text-indigo-600" />,
  window: <Wind className="w-5 h-5 text-sky-500" />,
}

const card = 'flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all'
const select =
  'w-full text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl px-2.5 py-2 focus:ring-2 focus:ring-blue-500 cursor-pointer'

export function SetupScreen({ at, onSource, demo, activities, onToggle, onNext, isLoading }: Props) {
  const days = [...new Set(demo.hours.filter((h) => h.endsWith('T20:00')))]
  return (
    <div className="flex flex-col min-h-full space-y-4">
      <h2 className="text-2xl font-bold tracking-tight text-slate-900 pt-1">Setup</h2>

      <div className={`${card} bg-slate-50/80 border-slate-100`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-100/70 flex items-center justify-center">
            <MapPin className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium leading-none mb-1">Location</p>
            <p className="text-sm font-semibold text-slate-800 leading-none">Hanoi, US Embassy station</p>
          </div>
        </div>
      </div>

      <fieldset className="space-y-2.5">
        <legend className="text-sm font-bold text-slate-800 mb-2">Which data should it run on?</legend>
        <button
          type="button"
          aria-pressed={at !== null}
          onClick={() => onSource(at ?? MOMENTS[0].at)}
          className={`${card} w-full text-left cursor-pointer ${
            at !== null ? 'bg-blue-50 border-blue-400' : 'bg-white border-slate-200'
          }`}
        >
          <Rewind className="w-5 h-5 text-blue-600 shrink-0" />
          <span className="flex-1">
            <span className="block text-sm font-semibold text-slate-900">Replay real days</span>
            <span className="block text-xs text-slate-500">The model never trained on these days, so you can check it against real readings.</span>
          </span>
        </button>
        {at !== null && (
          <div className="grid gap-2 pl-3">
            <select
              aria-label="Choose a moment"
              className={select}
              value={MOMENTS.some((m) => m.at === at) ? at : ''}
              onChange={(e) => e.target.value && onSource(e.target.value)}
            >
              <option value="">Another moment</option>
              {MOMENTS.map((m) => (
                <option key={m.at} value={m.at}>{m.name}</option>
              ))}
            </select>
            <select aria-label="Choose a day" className={select} value={at} onChange={(e) => onSource(e.target.value)}>
              {days.map((d) => (
                <option key={d} value={d}>21:00, {fullDate(d)}</option>
              ))}
            </select>
          </div>
        )}
        <button
          type="button"
          aria-pressed={at === null}
          onClick={() => onSource(null)}
          className={`${card} w-full text-left cursor-pointer ${
            at === null ? 'bg-blue-50 border-blue-400' : 'bg-white border-slate-200'
          }`}
        >
          <Radio className="w-5 h-5 text-amber-600 shrink-0" />
          <span className="flex-1">
            <span className="block text-sm font-semibold text-slate-900">Tomorrow (experimental)</span>
            <span className="block text-xs text-slate-500">Uses live data. Less accurate, because no station feeds it.</span>
          </span>
        </button>
      </fieldset>

      <div>
        <h3 className="text-sm font-bold text-slate-800 mb-2">What are your plans?</h3>
        <div className="space-y-2.5">
          {activities.map((a) => (
            <div key={a.id} className={`${card} bg-white border-slate-200/90`}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center">{ICONS[a.id]}</div>
                <p className="text-sm font-semibold text-slate-900">{a.name}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={a.on}
                aria-label={a.name}
                onClick={() => onToggle(a.id)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  a.on ? 'bg-blue-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg transition ${
                    a.on ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={onNext}
        disabled={isLoading}
        className="mt-auto w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl font-bold text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        <Sparkles className="w-4 h-4 text-amber-300" />
        <span>{isLoading ? 'Running TimeXer…' : 'Run TimeXer'}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  )
}
