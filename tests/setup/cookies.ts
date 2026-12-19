import { vi } from 'vitest'

export const jar = new Map<string, string>()

export const cookiesMock = {
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: vi.fn((name: string, value: string) => void jar.set(name, value)),
    delete: (name: string) => void jar.delete(name),
  }),
}
