import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: { DATABASE_URL: 'file:./test.db' },
    globalSetup: ['tests/setup/global-db.ts'],
    fileParallelism: false,
    typecheck: {
      enabled: true,
      include: ['tests/**/*.test.ts'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
})
