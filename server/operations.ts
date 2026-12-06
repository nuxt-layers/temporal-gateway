import type { TemporalOperations } from '../shared/temporal-operations'
import type { QualifiedClock } from '../dist/index.js'
import type { DesktopProvider } from '../dist/temporal-client.js'

type Reader = Pick<DesktopProvider, 'readiness' | 'inspectQueue' | 'inventory' | 'close'>
export type TemporalObservationContext = {
  namespace: string
  queue: string
  adapterRevision: string
  clock: QualifiedClock
  // Trusted host constructs a scoped Reader only after server authorisation.
  reader: (() => Reader) | null
}

/** Does not authorise a caller. Invoke only behind the host's authorised server boundary. */
export async function observeTemporalOperations(context: TemporalObservationContext): Promise<TemporalOperations> {
  const unavailable = (state: TemporalOperations['state']): TemporalOperations => ({
    state, namespace: context.namespace, adapterRevision: context.adapterRevision,
    observedAt: null, source: 'temporal-provider',
    queue: { name: context.queue, state: 'unknown' },
    inventory: { state: 'unknown', executions: null, schedules: null, coverage: 'unavailable' },
  })
  if (!context.reader) return unavailable('not-configured')
  let reader: Reader | undefined
  let result = unavailable('degraded')
  try {
    reader = context.reader()
    await reader.readiness()
    const [queue, inventory] = await Promise.all([reader.inspectQueue(context.queue), reader.inventory()])
    result = {
      ...result, queue: { name: context.queue, ...queue }, inventory,
      state: queue.state === 'observed' && inventory.state === 'observed' ? 'ready' : 'degraded',
    }
  } catch { result = unavailable('degraded') }
  finally {
    if (reader) try { await reader.close() } catch { result = unavailable('degraded') }
  }
  try {
    const now = await context.clock.now()
    if (typeof now !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(now) || !Number.isFinite(Date.parse(now)) || new Date(now).toISOString().slice(0,19) !== now.slice(0,19)) return unavailable('degraded')
    return { ...result, observedAt: now }
  } catch { return unavailable('degraded') }
}
