import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto'

const g = global as any

function secret(): string {
  const s = process.env.SESSION_SECRET
  if (s) return s
  if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET tanımlı değil')
  g.devSessionSecret ??= randomBytes(32).toString('hex')
  return g.devSessionSecret
}

const mac = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url')

export function sign(value: string) {
  return `${value}.${mac(value)}`
}

export function unsign(token: string | undefined): string | null {
  if (!token) return null
  const i = token.lastIndexOf('.')
  if (i <= 0) return null
  const value = token.slice(0, i)
  return safeEqual(token.slice(i + 1), mac(value)) ? value : null
}

export function safeEqual(a: string, b: string) {
  const h = (s: string) => createHash('sha256').update(s).digest()
  return timingSafeEqual(h(a), h(b))
}
