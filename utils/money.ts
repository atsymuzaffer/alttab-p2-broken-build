import { TAX_RATE } from '@/lib/config'

const fmt = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })

export function formatTL(amount: number): string {
  return fmt.format(amount || 0)
}

export function round2(n: number) {
  const x = Number(n.toPrecision(15))
  return Number(Math.round(Number(x + 'e2')) + 'e-2')
}

export function toKurus(n: number) {
  return Math.round(n * 100)
}

export function fromKurus(k: number) {
  return k / 100
}

export const applyKdv = (n: number, rate = TAX_RATE) => n * (1 + rate)
