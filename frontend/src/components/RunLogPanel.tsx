import { num } from '../services/api'
import type { Prediction, RunLog } from '../types'

export function RunLogPanel({ log, latest }: { log: RunLog[]; latest: Prediction | null }) {
  return (
    <aside className="hidden lg:flex w-[460px] h-[844px] flex-col text-slate-300" aria-label="Model run log">
      <h2 className="text-xl font-bold text-white">Model run log</h2>
      <p className="mt-1 text-sm text-slate-400">
        Each row is one TimeXer run on the server. Change an input and both the input hash and the result change. Keep
        it the same and the result stays the same.
      </p>
      {latest && (
        <p className="mt-3 text-sm">
          3 TimeXer networks, {(latest.parameters / 1e6).toFixed(2)} million parameters, running on{' '}
          {latest.device.toUpperCase()}
        </p>
      )}
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="sticky top-0 bg-slate-950 text-slate-400">
            <tr>
              <th className="py-2 pr-2">Run</th>
              <th className="p-2">Time</th>
              <th className="p-2">Input</th>
              <th className="p-2">Hash</th>
              <th className="p-2 text-right">µg/m³</th>
              <th className="py-2 pl-2 text-right">ms</th>
            </tr>
          </thead>
          <tbody>
            {log.map((r) => (
              <tr key={r.run} className="border-t border-slate-800">
                <td className="py-2 pr-2">{r.run}</td>
                <td className="p-2">{r.time}</td>
                <td className="p-2">{r.what}</td>
                <td className="p-2 font-mono">{r.inputHash}</td>
                <td className="p-2 text-right font-bold text-white">{num(r.mean)}</td>
                <td className="py-2 pl-2 text-right">{num(r.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </aside>
  )
}
