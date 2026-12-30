import { ArrowRight, Cloud, CloudRain, Cpu, Pause, Play, RotateCcw, SkipForward, Wind } from 'lucide-react'
import {
  CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { addHours, clockAfter, dateAfter, dayMonth, fullDate, num } from '../services/api'
import { NO_CHANGE } from '../services/presets'
import type { Prediction, WeatherHour, WhatIf } from '../types'

const SHOWN = 48 // past hours on the chart

interface Props {
  now: Prediction
  start: Prediction // the forecast made when this replay began; kept on the chart to be checked against
  whatIf: WhatIf
  onWhatIf: (w: WhatIf) => void
  playing: boolean
  onPlay: () => void
  onStep: () => void
  onRestart: () => void
  canStep: boolean
  isLoading: boolean
  limit: number
  onNext: () => void
}

function weatherIcon(w: WeatherHour) {
  if (w.rain >= 0.2) return <CloudRain className="w-5 h-5 text-blue-500" aria-label="rain" />
  if (w.wind >= 15) return <Wind className="w-5 h-5 text-sky-500" aria-label="windy" />
  return <Cloud className="w-5 h-5 text-slate-400" aria-label="calm and dry" />
}

function Slider({ label, value, text, ...rest }: { label: string; value: number; text: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const { onChange, ...range } = rest
  return (
    <label className="grid grid-cols-[7.5rem_1fr_4rem] items-center gap-2 text-xs font-medium text-slate-700">
      {label}
      <input type="range" value={value} {...range} onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-blue-600 cursor-pointer h-6" />
      <span className="text-right font-bold tabular-nums">{text}</span>
    </label>
  )
}

export function ForecastScreen(p: Props) {
  const { now, start, whatIf, limit } = p
  const tomorrow = now.last.endsWith('20:00')
  const changed = whatIf.wind !== 1 || whatIf.rain !== 0 || whatIf.dust !== 1
  const elapsed = Math.round((Date.parse(now.last) - Date.parse(start.last)) / 3600_000)
  const first = addHours(now.last, 1 - SHOWN)
  const past = now.past.slice(-SHOWN)
  const points = Array.from({ length: SHOWN + now.pred.length }, (_, i) => ({
    i,
    past: past[i] ?? null,
    pred: i >= SHOWN ? now.pred[i - SHOWN] : null,
    old: elapsed > 0 ? (start.pred[i - SHOWN + elapsed] ?? null) : null,
  }))
  const names: Record<string, string> = { past: now.source === 'live' ? 'CAMS estimate' : 'Measured', pred: 'Forecast now', old: 'Forecast at replay start' }
  const midnights = points.filter(({ i }) => addHours(first, i).endsWith('00:00')).map(({ i }) => i)

  return (
    <div className="flex flex-col min-h-full space-y-3">
      <div className="flex items-end justify-between pt-1">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          {tomorrow ? 'Tomorrow' : 'Next 24 hours'}
        </h2>
        <p className="text-xs font-semibold text-slate-600">
          {now.source === 'live' ? 'Live' : 'Replay'}: {clockAfter(now.last)}, {dateAfter(now.last)}
        </p>
      </div>

      <div className={`p-4 rounded-3xl border ${now.warn ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50 border-emerald-200'}`}
        aria-live={p.playing ? 'off' : 'polite'}>
        <p className={`text-3xl font-extrabold tracking-tight tabular-nums ${now.warn ? 'text-amber-800' : 'text-emerald-800'}`}>
          {num(now.mean)} <span className="text-base font-bold">µg/m³</span>
        </p>
        <p className="text-sm font-bold text-slate-800">{now.warn ? 'Dusty. Wear a mask outside.' : 'Low dust. Fine to go out.'}</p>
        <p className="text-xs text-slate-600 mt-0.5">
          {changed
            ? `Without your changes: ${num(now.unchanged)} µg/m³`
            : `${tomorrow ? 'Daily' : '24-hour'} average. Alerts from ${num(now.cut)} up.`}
        </p>
      </div>

      <div className="flex items-center justify-between p-2.5 rounded-2xl border bg-emerald-50/90 border-emerald-200/80 text-emerald-950 text-xs">
        <span className="flex items-center gap-1.5 font-bold">
          <Cpu className="w-3.5 h-3.5" /> Run {now.run} ({now.device.toUpperCase()})
        </span>
        <span className="font-mono">{now.inputHash}, {num(now.ms)} ms</span>
      </div>

      {now.source === 'replay' ? (
        <div className="flex items-center gap-2">
          <button onClick={p.onPlay} disabled={!p.canStep}
            className="flex-1 min-h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer">
            {p.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {p.playing ? 'Pause' : 'Play time forward'}
          </button>
          <button onClick={p.onStep} disabled={!p.canStep || p.playing || p.isLoading}
            className="min-h-11 px-3 rounded-xl border border-slate-300 text-sm font-semibold flex items-center gap-1 disabled:opacity-50 cursor-pointer">
            <SkipForward className="w-4 h-4" /> 1 hour
          </button>
          <button onClick={p.onRestart} disabled={elapsed === 0} aria-label="Back to the start"
            className="min-h-11 min-w-11 rounded-xl border border-slate-300 flex items-center justify-center disabled:opacity-50 cursor-pointer">
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <p className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-amber-900 text-xs">
          Experimental: the input is a CAMS estimate, and so far this is no better than assuming tomorrow equals today.
          {now.preliminary && ' Preliminary until 21:00.'}
        </p>
      )}

      <figure className="bg-white rounded-3xl p-3 border border-slate-200/90">
        <div className="h-44" role="img" aria-label="Hourly PM2.5, measured and forecast">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="i" type="number" domain={[0, points.length - 1]} ticks={midnights}
                tickFormatter={(i: number) => dayMonth(addHours(first, i))}
                tick={{ fontSize: 11, fill: '#475569' }} stroke="#cbd5e1" />
              <YAxis domain={[0, (m: number) => Math.max(120, Math.ceil(m / 40) * 40)]} tickLine={false} axisLine={false}
                tick={{ fontSize: 11, fill: '#475569' }} />
              <ReferenceLine y={limit} stroke="#b45309" strokeDasharray="3 4" />
              <ReferenceLine x={SHOWN - 0.5} stroke="#475569" />
              <Tooltip labelFormatter={(i) => { const h = addHours(first, Number(i)); return `${h.slice(11)}, ${fullDate(h)}` }}
                formatter={(v, k) => [`${num(Number(v))} µg/m³`, names[String(k)]]} contentStyle={{ fontSize: 12 }} />
              <Line dataKey="old" stroke="#94a3b8" strokeWidth={2} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
              <Line dataKey="past" stroke="#0f172a" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line dataKey="pred" stroke="#2563eb" strokeWidth={3} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <figcaption className="mt-1 flex flex-wrap gap-x-4 text-[11px] font-semibold">
          <span className="text-slate-900">{now.source === 'live' ? 'CAMS estimate' : 'Measured'}</span>
          <span className="text-blue-600">TimeXer forecast now</span>
          {elapsed > 0 && <span className="text-slate-500">Forecast at replay start</span>}
        </figcaption>
      </figure>

      <div className="flex items-center justify-around py-1.5 px-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
        {[0, 6, 12, 18, 24].map((h) => (
          <div key={h} className="flex flex-col items-center gap-0.5">
            <span className="text-[11px] text-slate-500">{addHours(now.last, h + 1).slice(11, 13)}h</span>
            {weatherIcon(now.weather[h])}
            <span className="font-semibold">{Math.round(now.weather[h].temperature)}°</span>
          </div>
        ))}
      </div>

      <fieldset className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1.5">
        <legend className="sr-only">Change the inputs</legend>
        <div className="flex items-center justify-between min-h-6">
          <p className="text-sm font-bold text-slate-800">What if…?</p>
          {changed && (
            <button onClick={() => p.onWhatIf(NO_CHANGE)} className="text-xs font-semibold text-blue-600 cursor-pointer">
              Reset
            </button>
          )}
        </div>
        <Slider label="Extra rain" value={whatIf.rain} min={0} max={5} step={0.5} text={`${num(whatIf.rain)} mm/h`}
          onChange={(rain) => p.onWhatIf({ ...whatIf, rain })} />
        <Slider label="Coming wind" value={whatIf.wind} min={0} max={3} step={0.25} text={`× ${whatIf.wind}`}
          onChange={(wind) => p.onWhatIf({ ...whatIf, wind })} />
        <Slider label="Past week's dust" value={whatIf.dust} min={0.25} max={2.5} step={0.25} text={`× ${whatIf.dust}`}
          onChange={(dust) => p.onWhatIf({ ...whatIf, dust })} />
      </fieldset>

      <button onClick={p.onNext}
        className="mt-auto w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl font-bold text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer">
        See suggestions <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  )
}
