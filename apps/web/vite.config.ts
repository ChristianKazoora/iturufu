import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // Fake-timer tests do real work, and CI machines are slow.
  test: { testTimeout: 20_000, environment: 'jsdom', setupFiles: './test/setup.ts', include: ['test/**/*.test.{ts,tsx}'] },
})
