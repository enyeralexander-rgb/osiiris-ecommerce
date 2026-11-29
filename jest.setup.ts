import '@testing-library/jest-dom'

// Mock environment variables for tests
process.env.DATABASE_URL = 'postgres://test'
process.env.AUTH_SECRET = 'test-secret-for-jest'
