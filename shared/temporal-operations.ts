export type TemporalEntry = { reference: string; status: string }
export type TemporalOperations = {
  state: 'ready' | 'degraded' | 'not-configured'
  namespace: string
  adapterRevision: string
  observedAt: string | null
  source: 'temporal-provider'
  queue: { name: string; state: 'observed' | 'unknown'; workflowPollers?: number; activityPollers?: number }
  inventory: { state: 'observed' | 'unknown'; executions: readonly TemporalEntry[] | null; schedules: readonly TemporalEntry[] | null; coverage: 'first-page-only' | 'unavailable' }
}
