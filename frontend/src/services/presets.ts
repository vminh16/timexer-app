import type { WhatIf } from '../types'

export const NO_CHANGE: WhatIf = { wind: 1, rain: 0, dust: 1 }

// Moments worth showing. The last one is a miss: the model is not always right.
export const MOMENTS = [
  { at: '2024-12-09T20:00', name: 'Dust about to surge' },
  { at: '2024-11-25T20:00', name: 'Monsoon arriving, dust about to drop' },
  { at: '2025-01-13T20:00', name: 'Middle of a heavy episode' },
  { at: '2024-11-04T20:00', name: 'A day the model missed' },
]
