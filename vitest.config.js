import { defineConfig } from 'vitest/config'

// Pin the time zone so month/hour bucketing in tests is deterministic.
process.env.TZ = 'UTC'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
