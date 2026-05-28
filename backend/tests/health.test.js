process.env.YC_STORAGE_BUCKET = 'dummy'
process.env.YC_STORAGE_ACCESS_KEY_ID = 'x'
process.env.YC_STORAGE_SECRET_ACCESS_KEY = 'y'

import { vi, describe, it, expect } from 'vitest'
vi.mock('../src/libs/storage.js', () => ({
  uploadObject: async () => 'dummy-key',
  downloadObject: async () => ({ Body: Buffer.from('') }),
  deleteObject: async () => {},
  streamObjectToResponse: async () => {},
}))

import request from 'supertest'
import app from '../src/server.js'

describe('smoke: health endpoint', () => {
  it('GET /__health returns 200 and ok true', async () => {
    const res = await request(app).get('/__health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ok: true })
  })
})
