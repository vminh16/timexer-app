import type { Demo, History, Prediction, WhatIf } from '../types'

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    signal: AbortSignal.timeout(30000),
    ...(body !== undefined && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json()
}

export const fetchHistory = () => call<History>('/api/history')
export const fetchDemo = () => call<Demo>('/api/demo')
export const predict = (at: string | null, whatIf: WhatIf) => call<Prediction>('/api/predict', { at, ...whatIf })

export const num = (v: number) => v.toFixed(1)

// Times are Hanoi wall-clock strings such as 2024-11-25T20:00; UTC arithmetic keeps them that way.
export const addHours = (at: string, n: number) =>
  new Date(Date.parse(`${at}:00Z`) + n * 3600_000).toISOString().slice(0, 16)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const dayMonth = (at: string) => `${Number(at.slice(8, 10))} ${MONTHS[Number(at.slice(5, 7)) - 1]}`
export const fullDate = (at: string) => `${dayMonth(at)} ${at.slice(0, 4)}`
// `last` names the hour just measured, so the clock now shows one hour later.
export const clockAfter = (last: string) => addHours(last, 1).slice(11)
export const dateAfter = (last: string) => fullDate(addHours(last, 1))
