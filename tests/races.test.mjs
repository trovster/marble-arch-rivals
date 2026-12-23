import { Worker } from 'node:worker_threads'
import { test } from 'node:test'
import { TRACKS } from '../src/sim/Tracks.ts'

for (const name in TRACKS) {
  const result = new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./season.mjs', import.meta.url), { workerData: name })
    worker.on('error', reject)
    worker.on('exit', (code) => (code ? reject(new Error(name + ' exited ' + code)) : resolve()))
  })
  result.catch(() => {}) // The runner awaits these concurrently started workers in track order.
  test(name + ' – all finish, fair gates and overtaking', () => result)
}
