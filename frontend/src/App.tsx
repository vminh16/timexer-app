import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccuracyView } from './components/AccuracyView'
import { ForecastScreen } from './components/ForecastScreen'
import { PhoneFrame } from './components/PhoneFrame'
import { RunLogPanel } from './components/RunLogPanel'
import { SetupScreen } from './components/SetupScreen'
import { SuggestionScreen } from './components/SuggestionScreen'
import { addHours, clockAfter, dayMonth, fetchDemo, fetchHistory, num, predict } from './services/api'
import { MOMENTS, NO_CHANGE } from './services/presets'
import type { Activity, Demo, History, Prediction, RunLog, WhatIf } from './types'

const TICK_MS = 700

const describe = (r: Prediction, w: WhatIf) =>
  [
    r.source === 'live' ? 'Live' : `${clockAfter(r.last)} ${dayMonth(addHours(r.last, 1))}`,
    w.rain !== 0 && `rain +${num(w.rain)}`,
    w.wind !== 1 && `wind ×${w.wind}`,
    w.dust !== 1 && `dust ×${w.dust}`,
  ].filter(Boolean).join(', ')

export default function App() {
  const [step, setStep] = useState(1)
  const [history, setHistory] = useState<History | null>(null)
  const [demo, setDemo] = useState<Demo | null>(null)
  const [at, setAt] = useState<string | null>(MOMENTS[0].at)
  const [whatIf, setWhatIf] = useState<WhatIf>(NO_CHANGE)
  const [now, setNow] = useState<Prediction | null>(null)
  const [start, setStart] = useState<Prediction | null>(null)
  const [log, setLog] = useState<RunLog[]>([])
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [activities, setActivities] = useState<Activity[]>([
    { id: 'run', name: 'Exercise outdoors', on: true },
    { id: 'school', name: 'Take the kids to school', on: true },
    { id: 'window', name: 'Open the windows', on: true },
  ])
  const latest = useRef(0)
  const slide = useRef(0)
  const hours = useMemo(() => new Set(demo?.hours), [demo])

  const load = useCallback(() => {
    Promise.all([fetchHistory(), fetchDemo()]).then(
      ([h, d]) => { setHistory(h); setDemo(d) },
      () => setError('Could not reach the server.'),
    )
  }, [])
  useEffect(load, [load])

  const run = useCallback(async (when: string | null, w: WhatIf, fresh = false) => {
    const id = ++latest.current
    setBusy(true)
    try {
      const r = await predict(when, w)
      setLog((old) => [{
        run: r.run, time: new Date().toLocaleTimeString('en-GB'), what: describe(r, w),
        inputHash: r.inputHash, mean: r.mean, ms: r.ms,
      }, ...old].slice(0, 200))
      if (id !== latest.current) return // a newer request is on its way
      setNow(r)
      if (fresh) setStart(r)
      setError('')
    } catch {
      if (id !== latest.current) return
      setPlaying(false)
      setError(when ? 'The model could not run. Try again.' : 'Live data is unavailable. Try again, or replay past days instead.')
    } finally {
      if (id === latest.current) setBusy(false)
    }
  }, [])

  const begin = async (when: string | null) => {
    clearTimeout(slide.current)
    setPlaying(false)
    setWhatIf(NO_CHANGE)
    setNow(null)
    setAt(when)
    setStep(2)
    await run(when, NO_CHANGE, true)
  }

  const next = now?.source === 'replay' ? addHours(now.last, 1) : null
  const canStep = next !== null && hours.has(next)

  useEffect(() => {
    if (!playing || !canStep || busy) return
    const timer = setTimeout(() => run(next, whatIf), TICK_MS)
    return () => clearTimeout(timer)
  }, [playing, canStep, busy, next, whatIf, run])

  const changeWhatIf = (w: WhatIf) => {
    setWhatIf(w)
    clearTimeout(slide.current) // a drag fires many events; run once it settles
    if (now) slide.current = window.setTimeout(() => run(now.source === 'live' ? null : now.last, w), 200)
  }

  const goTo = (s: number) => {
    setPlaying(false)
    if ((s === 2 || s === 3) && !now) begin(at)
    else setStep(s)
  }

  const chooseSource = (when: string | null) => {
    latest.current++ // drop a run still on its way for the old choice
    setBusy(false)
    setAt(when)
    setNow(null)
  }

  return (
    <PhoneFrame currentStep={step} clock={now ? clockAfter(now.last) : '21:00'} onStepChange={goTo}
      aside={<RunLogPanel log={log} latest={now} />}>
      {error && (
        <div role="alert" className="mb-3 p-3 bg-red-50 rounded-2xl border border-red-200 text-red-900 text-sm">
          <p>{error}</p>
          <button className="min-h-11 font-bold cursor-pointer"
            onClick={() => { setError(''); if (demo) begin(now?.last && now.source === 'replay' ? now.last : at); else load() }}>
            Try again
          </button>
        </div>
      )}
      {!demo && !error && <p role="status">Loading…</p>}
      {demo && step === 1 && (
        <SetupScreen at={at} onSource={chooseSource} demo={demo} activities={activities} isLoading={busy}
          onToggle={(id) => setActivities((l) => l.map((a) => (a.id === id ? { ...a, on: !a.on } : a)))}
          onNext={() => begin(at)} />
      )}
      {step === 2 && !now && !error && <p role="status">Running TimeXer…</p>}
      {step === 2 && now && start && history && (
        <ForecastScreen now={now} start={start} whatIf={whatIf} onWhatIf={changeWhatIf} playing={playing && canStep}
          onPlay={() => setPlaying(!playing)} onStep={() => run(next, whatIf)} onRestart={() => begin(start.last)}
          canStep={canStep} isLoading={busy} limit={history.limit} onNext={() => goTo(3)} />
      )}
      {step === 3 && now && (
        <SuggestionScreen now={now} activities={activities} onBack={() => setStep(2)} onReset={() => setStep(1)} />
      )}
      {step === 4 && history && <AccuracyView history={history} />}
    </PhoneFrame>
  )
}
