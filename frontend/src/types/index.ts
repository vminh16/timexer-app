export interface WhatIf {
  wind: number // times the forecast wind
  rain: number // mm added to every coming hour
  dust: number // times the past week's PM2.5
}

export interface WeatherHour {
  temperature: number
  rain: number
  wind: number
}

export interface Prediction {
  source: 'live' | 'replay'
  last: string
  preliminary: boolean
  past: (number | null)[]
  pred: number[]
  weather: WeatherHour[]
  mean: number
  unchanged: number
  warn: boolean
  cut: number
  run: number
  inputHash: string
  ms: number
  device: string
  parameters: number
}

export interface Demo {
  trainedBefore: string
  hours: string[]
}

export interface RunLog {
  run: number
  time: string
  what: string
  inputHash: string
  mean: number
  ms: number
}

export interface Accuracy {
  name: string
  mae: number
  missed: number
  falseAlarm: number
}

export interface History {
  limit: number
  badDays: number
  days: { date: string; mean: number; truth: number; warn: boolean }[]
  table: Accuracy[]
}

export interface Activity {
  id: string
  name: string
  on: boolean
}
