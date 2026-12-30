import { num } from '../services/api'
import type { History } from '../types'

const MAIN = 'TimeXer level2_patch12'
const LIVE = 'TimeXer live (CAMS input)'
const NAMES: [string, string][] = [
  ['same as today', 'Same as today'],
  ['CAMS*', 'CAMS (European model)'],
  [LIVE, 'TimeXer, CAMS input (live mode)'],
  [MAIN, 'TimeXer, station input'],
  ['trees', 'Boosted trees'],
  ['TimeXer + trees', 'TimeXer + trees'],
]

export function AccuracyView({ history }: { history: History }) {
  const rows = NAMES.flatMap(([key, label]) => {
    const r = history.table.find((x) => x.name === key)
    return r ? [{ ...r, label }] : []
  })
  return (
    <>
      <h2 className="text-xl font-bold">
        Tested on {history.days.length} days, {history.badDays} of them dusty
      </h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="border-b border-slate-500 text-right">
              <th className="py-2 pr-2 text-left">Method</th>
              <th className="p-2">Daily error (µg/m³)</th>
              <th className="p-2">Dusty days missed</th>
              <th className="py-2 pl-2">False alarms</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className={`border-b border-slate-200 text-right ${r.name === MAIN ? 'font-bold' : ''}`}>
                <td className="py-3 pr-2 text-left">{r.label}</td>
                <td className="p-2">{num(r.mae)}</td>
                <td className="p-2">{r.missed}</td>
                <td className="py-2 pl-2">{r.falseAlarm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        A dusty day averages above {history.limit} µg/m³. Test period: Feb 2024 to Apr 2025. The CAMS values are fresher
        than what is really available at 21:00, which slightly favours CAMS and the live mode.
      </p>
    </>
  )
}
