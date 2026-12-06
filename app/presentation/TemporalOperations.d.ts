import type { DefineComponent } from 'vue'
import type { TemporalOperations } from '../../shared/temporal-operations'
export type TemporalMessageKey = 'title' | 'documentTitle' | 'description' | 'navigation' | 'overview' | 'workers' | 'executions' | 'failures' | 'refresh' | 'search' | 'checking' | 'denied' | 'pending' | 'failed' | 'ready' | 'degraded' | 'notConfigured' | 'namespace' | 'source' | 'reader' | 'time' | 'unqualified' | 'revision' | 'queue' | 'workflowPollers' | 'activityPollers' | 'queueUnavailable' | 'workerBoundary' | 'coverage' | 'executionsLabel' | 'schedulesLabel' | 'failureRecords' | 'reference' | 'status' | 'unavailable' | 'empty' | 'filtered' | 'failureUnavailable' | 'failureEmpty' | 'failureCount' | 'reconciliation' | 'noControls' | 'unknown' | 'running' | 'completed' | 'executionFailed' | 'cancelled' | 'terminated' | 'continued' | 'timedOut' | 'paused' | 'active'
export type TemporalPresentationProps = {
  access: 'checking' | 'denied' | 'permitted'
  load: () => Promise<TemporalOperations>
  locale?: string
  messages?: Partial<Record<TemporalMessageKey, string>>
}
declare const TemporalOperationsView: DefineComponent<TemporalPresentationProps>
export default TemporalOperationsView
