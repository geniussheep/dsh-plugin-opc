export interface WatchStateStreamItem<Item> {
  readonly value: Item
  accept(): void
}

export interface WatchStateStream<Item> extends AsyncIterable<WatchStateStreamItem<Item>> {
  dispose(): Promise<void>
}

export interface WatchStateStreamOptions<Item> {
  readonly name: string
  readonly open: (signal: AbortSignal) => AsyncIterable<Item>
  readonly ended: (accepted: boolean) => Error
}

export interface WatchStateRemote {
  $stream?<Item>(options: WatchStateStreamOptions<Item>): WatchStateStream<Item>
}

const DEFAULT_RETRY_DELAY_MS = 500
const CARRIER_LOST_CODE = 'gateway/carrier-lost'

function isCarrierLostError(error: unknown): boolean {
  return error instanceof Error
    && 'code' in error
    && (error as { code?: unknown }).code === CARRIER_LOST_CODE
}

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, delayMs)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export function createWatchState(
  remote: WatchStateRemote,
  openRaw: (signal: AbortSignal) => AsyncIterable<string>,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
): (signal: AbortSignal) => AsyncIterable<string> {
  return async function* (signal: AbortSignal): AsyncIterable<string> {
    if (signal.aborted) return

    let managed: WatchStateStream<string> | undefined
    if (typeof remote.$stream === 'function') {
      try {
        managed = remote.$stream<string>({
          name: 'OPC state',
          open: openRaw,
          ended: () => Object.assign(new Error('opc state stream ended'), { code: CARRIER_LOST_CODE }),
        })
      } catch {
        managed = undefined
      }
    }

    if (managed !== undefined) {
      const onAbort = () => {
        void managed.dispose()
      }
      signal.addEventListener('abort', onAbort, { once: true })
      try {
        for await (const frame of managed) {
          if (signal.aborted) return
          frame.accept()
          yield frame.value
        }
        return
      } finally {
        signal.removeEventListener('abort', onAbort)
        await managed.dispose()
      }
    }

    while (!signal.aborted) {
      try {
        for await (const frame of openRaw(signal)) {
          if (signal.aborted) return
          yield frame
        }
      } catch (error) {
        if (signal.aborted) return
        if (!isCarrierLostError(error)) throw error
      }
      if (signal.aborted) return
      await waitForRetry(retryDelayMs, signal)
    }
  }
}
