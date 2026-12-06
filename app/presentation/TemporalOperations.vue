<script setup lang="ts">
import type { TemporalEntry, TemporalOperations } from '../../shared/temporal-operations'

const messages = {
  title: 'Temporal operations', documentTitle: 'Temporal operations · Administration',
  description: 'Read-only technical observations. Provider completion does not establish a business outcome.',
  navigation: 'Temporal operations navigation', overview: 'Overview', workers: 'Workers',
  executions: 'Executions and schedules', failures: 'Failures and reconciliation',
  refresh: 'Refresh observations', search: 'Search references or statuses',
  checking: 'Checking local session…', denied: 'Installation administrator access is required.',
  pending: 'Reading secured provider observations…',
  failed: 'The observation request failed. No cached provider evidence is displayed.',
  ready: 'Ready', degraded: 'Degraded or unavailable', notConfigured: 'Not configured',
  namespace: 'Scoped namespace', source: 'Source', reader: 'Temporal provider · Reader',
  time: 'Qualified observation time', unqualified: 'Not qualified', revision: 'Gateway revision',
  queue: 'Scoped task queue', workflowPollers: 'Workflow pollers', activityPollers: 'Activity pollers',
  queueUnavailable: 'Queue observations unavailable.',
  workerBoundary: 'Recent provider pollers are not proof of live workers. Worker build and drain state are not available from this observation.',
  coverage: 'First provider page only, up to 50 records of each kind. Gateway references only; not a complete history or unique execution count.',
  executionsLabel: 'Executions', schedulesLabel: 'Schedules', failureRecords: 'Technical failure and unknown status records',
  reference: 'Gateway reference', status: 'Provider status',
  unavailable: 'Unavailable — not an empty result.',
  empty: 'No matching Gateway references on this page.',
  filtered: 'No displayed records match this search.',
  failureUnavailable: 'Failure observations unavailable.',
  failureEmpty: 'No technical failure or unknown status records on this execution page.',
  failureCount: 'Technical failure or unknown status records on the displayed execution page',
  reconciliation: 'Uncertain operation receipts and business reconciliation remain with the originating capability. This dashboard cannot infer or resolve them.',
  noControls: 'No retry, cancel, drain or force-success controls are exposed.',
  unknown: 'Unknown', running: 'Running', completed: 'Completed', executionFailed: 'Failed',
  cancelled: 'Cancelled', terminated: 'Terminated', continued: 'Continued as new', timedOut: 'Timed out',
  paused: 'Paused', active: 'Active',
} as const
const props = defineProps<{
  access: 'checking' | 'denied' | 'permitted'
  load: () => Promise<TemporalOperations>
  locale?: string
  messages?: Partial<Record<keyof typeof messages, string>>
}>()
const t = (key: keyof typeof messages) => props.messages?.[key] ?? messages[key]
useHead(() => ({ title: t('documentTitle') }))
const route = useRoute()
const sections = ['overview', 'workers', 'executions', 'failures'] as const
type Section = typeof sections[number]
const section = computed<Section>(() => sections.find(key => key === route.query.section) ?? 'overview')
const navigation = computed(() => sections.map(key => ({
  key, label: t(key), current: section.value === key,
  to: { path: route.path, query: key === 'overview' ? {} : { section: key } },
})))
const paths: Record<Section, string> = {
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  workers: 'M4 7h16v5H4zM4 15h16v5H4zM8 9.5h.01M8 17.5h.01',
  executions: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  failures: 'M12 8v4M12 16h.01M10.3 3.9 2.5 18a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
}
const admin = computed(() => props.access === 'permitted')
const evidence = shallowRef<TemporalOperations | null>(null)
const pending = ref(false)
const failed = ref(false)
const search = ref('')
let request = 0
async function refresh() {
  if (!admin.value || pending.value) return
  const id = ++request
  pending.value = true
  failed.value = false
  evidence.value = null
  try {
    const result = await props.load()
    if (id === request && admin.value) evidence.value = result
  } catch { if (id === request) failed.value = true }
  finally { if (id === request) pending.value = false }
}
watch(() => props.access, access => {
  ++request
  evidence.value = null
  pending.value = false
  failed.value = false
  search.value = ''
  if (access === 'permitted') void refresh()
}, { immediate: true, flush: 'sync' })
onBeforeUnmount(() => { ++request })
watch(section, () => { search.value = '' })

const failures = computed(() => evidence.value?.inventory.executions?.filter(e => ['FAILED','TIMED_OUT','TERMINATED','UNKNOWN'].includes(e.status)) ?? null)
const groups = computed(() => section.value === 'failures'
  ? [{ label: t('failureRecords'), entries: failures.value }]
  : [{ label: t('executionsLabel'), entries: evidence.value?.inventory.executions ?? null },
     { label: t('schedulesLabel'), entries: evidence.value?.inventory.schedules ?? null }])
const columns = computed(() => [{ accessorKey: 'reference', header: t('reference') }, { accessorKey: 'status', header: t('status') }])
type Tone = 'neutral' | 'success' | 'info' | 'warning' | 'error' | 'notification'
const statuses: Record<string, { label: keyof typeof messages; tone: Tone }> = {
  RUNNING: { label: 'running', tone: 'info' },
  COMPLETED: { label: 'completed', tone: 'success' },
  FAILED: { label: 'executionFailed', tone: 'error' },
  CANCELLED: { label: 'cancelled', tone: 'neutral' },
  TERMINATED: { label: 'terminated', tone: 'error' },
  CONTINUED_AS_NEW: { label: 'continued', tone: 'info' },
  TIMED_OUT: { label: 'timedOut', tone: 'error' },
  UNKNOWN: { label: 'unknown', tone: 'warning' },
  active: { label: 'active', tone: 'info' },
  paused: { label: 'paused', tone: 'neutral' },
  unknown: { label: 'unknown', tone: 'warning' },
}
function statusOf(status: string) {
  return Object.hasOwn(statuses, status) ? statuses[status]! : { label: 'unknown' as const, tone: 'warning' as const }
}
function filtered(entries: readonly TemporalEntry[]) {
  const query = search.value.trim().toLocaleLowerCase(props.locale ?? 'en-GB')
  return query ? entries.filter(entry => [entry.reference, entry.status, t(statusOf(entry.status).label)]
    .some(value => value.toLocaleLowerCase(props.locale ?? 'en-GB').includes(query))) : entries
}
const healthLabel = computed(() => t(evidence.value?.state === 'ready' ? 'ready' : evidence.value?.state === 'degraded' ? 'degraded' : 'notConfigured'))
const healthTone = computed<Tone>(() => evidence.value?.state === 'ready' ? 'success' : evidence.value?.state === 'degraded' ? 'warning' : 'neutral')
const numberFormat = computed(() => new Intl.NumberFormat(props.locale ?? 'en-GB'))
const timeFormat = computed(() => new Intl.DateTimeFormat(props.locale ?? 'en-GB', { dateStyle: 'medium', timeStyle: 'long', timeZone: 'UTC' }))
function observedTime(value: string | null) {
  return value && Number.isFinite(Date.parse(value)) ? timeFormat.value.format(new Date(value)) : t('unqualified')
}
</script>

<template>
  <UiSurface as="section" :bordered="false" class="temporal-panel gap-step-md" labelled-by="temporal-title">
    <header class="grid min-w-0 gap-step-xs">
      <h1 id="temporal-title" class="text-title font-bold wrap-anywhere">{{ t('title') }}</h1>
      <p class="text-body text-pen-muted-default wrap-anywhere">{{ t('description') }}</p>
    </header>
    <p v-if="access === 'checking'" role="status">{{ t('checking') }}</p>
    <UiAlert v-else-if="!admin" tone="error">{{ t('denied') }}</UiAlert>
    <template v-else>
      <UiNavigation :label="t('navigation')" :items="navigation">
        <template #icon="{ item }">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-5" aria-hidden="true" focusable="false"><path :d="paths[item.key as Section]"/></svg>
        </template>
      </UiNavigation>
      <UiWorkspace>
        <template #toolbar>
          <div class="flex min-w-0 flex-wrap items-end gap-step-md">
            <label v-if="section === 'executions' || section === 'failures'" class="grid min-w-0 flex-1 gap-step-2xs">
              {{ t('search') }}
              <UiInput v-model="search" type="search" maxlength="128" :disabled="pending || !evidence" class="mt-0! min-h-[44px]!"/>
            </label>
            <UiButton touch-target :busy="pending" @click="refresh">{{ t('refresh') }}</UiButton>
          </div>
        </template>
        <div class="temporal-content gap-step-md">
          <h2 class="text-heading font-bold wrap-anywhere">{{ t(section) }}</h2>
          <p v-if="pending" role="status" aria-live="polite">{{ t('pending') }}</p>
          <UiAlert v-else-if="failed" tone="error">{{ t('failed') }}</UiAlert>
          <template v-if="evidence">
            <template v-if="section === 'overview'">
              <p role="status"><UiBadge :tone="healthTone">{{ healthLabel }}</UiBadge></p>
              <dl class="temporal-fields gap-step-md">
                <UiSurface as="div"><dt class="text-caption text-pen-muted-default">{{ t('namespace') }}</dt><dd class="font-semibold wrap-anywhere">{{ evidence.namespace }}</dd></UiSurface>
                <UiSurface as="div"><dt class="text-caption text-pen-muted-default">{{ t('source') }}</dt><dd class="font-semibold wrap-anywhere">{{ t('reader') }}</dd></UiSurface>
                <UiSurface as="div"><dt class="text-caption text-pen-muted-default">{{ t('time') }}</dt><dd class="font-semibold wrap-anywhere"><time v-if="evidence.observedAt" :datetime="evidence.observedAt">{{ observedTime(evidence.observedAt) }}</time><span v-else>{{ t('unqualified') }}</span></dd></UiSurface>
                <UiSurface as="div"><dt class="text-caption text-pen-muted-default">{{ t('revision') }}</dt><dd class="font-semibold wrap-anywhere">{{ evidence.adapterRevision }}</dd></UiSurface>
              </dl>
            </template>
            <template v-else-if="section === 'workers'">
              <p class="text-body wrap-anywhere">{{ t('queue') }}: {{ evidence.queue.name }}</p>
              <dl v-if="evidence.queue.state === 'observed'" class="temporal-fields gap-step-md">
                <UiSurface v-for="metric in (['workflowPollers', 'activityPollers'] as const)" :key="metric" as="div">
                  <dt class="text-caption text-pen-muted-default">{{ t(metric) }}</dt>
                  <dd class="text-title font-semibold tabular-nums">{{ evidence.queue[metric] === undefined ? t('unknown') : numberFormat.format(evidence.queue[metric]!) }}</dd>
                </UiSurface>
              </dl>
              <UiAlert v-else tone="warning">{{ t('queueUnavailable') }}</UiAlert>
              <p class="text-body text-pen-muted-default wrap-anywhere">{{ t('workerBoundary') }}</p>
            </template>
            <template v-else>
              <p class="text-body text-pen-muted-default wrap-anywhere">{{ t('coverage') }}</p>
              <template v-if="section === 'failures'">
                <p v-if="failures !== null" class="text-body wrap-anywhere">{{ t('failureCount') }}: {{ numberFormat.format(failures.length) }}</p>
                <p class="text-body wrap-anywhere">{{ t('reconciliation') }}</p>
                <p class="text-caption text-pen-muted-default">{{ t('noControls') }}</p>
              </template>
              <section v-for="group in groups" :key="group.label" class="temporal-content gap-step-sm">
                <h3 class="text-heading font-semibold wrap-anywhere">{{ group.label }}</h3>
                <UiAlert v-if="group.entries === null" tone="warning">{{ section === 'failures' ? t('failureUnavailable') : t('unavailable') }}</UiAlert>
                <UiEmptyState v-else-if="!group.entries.length" :title="section === 'failures' ? t('failureEmpty') : t('empty')"/>
                <UiEmptyState v-else-if="!filtered(group.entries).length" :title="t('filtered')"/>
                <UiTable v-else :data="filtered(group.entries)" :columns="columns" :label="group.label">
                  <template #cell="{ row, column, text }">
                    <UiBadge v-if="column.accessorKey === 'status'" :tone="statusOf(row.status).tone">{{ t(statusOf(row.status).label) }}</UiBadge>
                    <span v-else class="wrap-anywhere">{{ text }}</span>
                  </template>
                </UiTable>
              </section>
            </template>
          </template>
        </div>
      </UiWorkspace>
    </template>
  </UiSurface>
</template>

<style scoped>
.temporal-panel,.temporal-content{display:grid;grid-template-columns:minmax(0,1fr);min-width:0;max-width:100%}
.temporal-panel > *,.temporal-content > *,.temporal-fields > *{min-width:0;max-width:100%}
.temporal-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));align-items:stretch;min-inline-size:0}
</style>
