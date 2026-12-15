import assert from 'node:assert/strict'
import test from 'node:test'
import { createWatchState, type WatchStateStream } from '../src/client/watch-state.ts'

test('createWatchState uses remote.$stream, accepts each frame, and disposes on abort', async () => {
  let disposed = false
  let acceptedCount = 0
  let capturedName = ''
  let endedError: Error | undefined

  const watchState = createWatchState(
    {
      $stream(options) {
        capturedName = options.name
        endedError = options.ended(true)
        return {
          dispose: async () => {
            disposed = true
          },
          async *[Symbol.asyncIterator]() {
            yield {
              value: '{"signedIn":false}',
              accept: () => {
                acceptedCount++
              },
            }
            yield {
              value: '{"signedIn":true}',
              accept: () => {
                acceptedCount++
              },
            }
          },
        } as unknown as WatchStateStream<never>
      },
    },
    async function* () {},
  )

  const controller = new AbortController()
  const frames: string[] = []
  for await (const frame of watchState(controller.signal)) {
    frames.push(frame)
  }

  assert.equal(capturedName, 'OPC state')
  assert.equal((endedError as { code?: string })?.code, 'gateway/carrier-lost')
  assert.deepEqual(frames, ['{"signedIn":false}', '{"signedIn":true}'])
  assert.equal(acceptedCount, 2)
  assert.equal(disposed, true)
})

test('createWatchState falls back to carrier-lost retry loop when $stream is unavailable', async () => {
  let attempt = 0
  const watchState = createWatchState(
    {
      $stream() {
        throw new Error('client api: $stream requires interactions=answer')
      },
    },
    async function* (signal) {
      attempt++
      if (attempt === 1) {
        yield '{"step":1}'
        throw Object.assign(new Error('api gateway: Remote stream WebSocket closed'), {
          code: 'gateway/carrier-lost',
        })
      }
      if (!signal.aborted) {
        yield '{"step":2}'
      }
    },
    1,
  )

  const controller = new AbortController()
  const frames: string[] = []
  for await (const frame of watchState(controller.signal)) {
    frames.push(frame)
    if (frames.length === 2) controller.abort()
  }

  assert.equal(attempt, 2)
  assert.deepEqual(frames, ['{"step":1}', '{"step":2}'])
})

test('createWatchState rethrows non-carrier errors without swallowing them', async () => {
  const watchState = createWatchState(
    {},
    async function* () {
      throw new Error('permission denied')
    },
    1,
  )

  const controller = new AbortController()
  await assert.rejects(
    async () => {
      for await (const _frame of watchState(controller.signal)) {
      }
    },
    /permission denied/,
  )
})
