import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['scripts/smoke-test.test.jsx'],
  },
})
