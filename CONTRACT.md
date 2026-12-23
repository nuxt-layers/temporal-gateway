# Temporal Gateway — public contract

| Item | Status |
| --- | --- |
| Package | `@nuxt-layers/temporal-gateway`, existing development package 0.1.0 |
| Target contract | 1-target (approved design and reconciled public contract, TG-01–05); not an implemented or released API |
| Current baseline | [fc19fa3cc808](https://github.com/nuxt-layers/temporal-gateway/tree/fc19fa3cc808fc3b104f8ba1e5e9cb2e0d77f7f8); compiled foundation and optional workspace candidate |
| Authority | [Approved reconciled design](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/adapters/temporal-gateway/adapters-record.md), ADR-0015 and applicable standards |
| Verification | Historical foundation evidence is recorded below. No new implementation acceptance or compatibility test is claimed. |

The target is an additive, deliberately separate public interface. Current consumers retain the seven existing entry points and signatures in Appendix A. Do not replace or narrow these signatures, change legacy identifiers, or describe target operations as available today. Publish the new interface at the target compiled `./v1` entry only when implemented and accepted; the existing package manifest is unchanged by this documentation exercise. The target types and named operations below are the contract for independent implementation and synthetic substitutes; all design requirements later in this document apply to that interface. Any change to an existing observable contract requires ADR-0008 assessment, migration and approval. No production fallback to the narrower legacy contract.

## Target entry points and TypeScript surface

The root retains legacy interfaces; `./temporal/client` retains client-only Desktop adapter, `./temporal` retains worker adapter; `./nuxt`, `./presentation`, `./operations` (type-only) and `./nuxt/server` retain their existing shapes. The new `./v1` is server-only compiled ESM and declarations, framework-independent. It exports the types and functions below; the target provider adapter is supplied through the new structural port, not an SDK object. Browser-safe target snapshot types are available as type imports only. Node >=26, SDK 1.24.0 is the existing selected candidate; the H2 provider and exact installed accepted versions must be checked during activation; no blanket version compatibility assertion.

```ts
export type Id = string
export type Instant = string
export type Role = 'Reader' | 'Writer' | 'Worker'
export type Kind = 'execution' | 'schedule'
export type ScopeV1 = Readonly<{
  installationId: Id; owner: Id;
  organisationId?: Id; groupId?: Id; accountId?: Id; subjectId?: Id
} & ({ scopeKind: 'installation'; tenantId?: never } |
     { scopeKind: 'tenant'; tenantId: Id })>
export type Resource = Readonly<{ scope: ScopeV1; kind: Kind; resourceId: Id }>
export type Request = Readonly<{
  resource: Resource; sourceRevision: number; operationId: Id;
  correlation: Id; deadline: Instant
}>
export type Call = Readonly<{ correlation: Id; deadline: Instant }>
export type Limits = Readonly<{
  rpcTimeoutMs: number; startupTimeoutMs: number; drainTimeoutMs: number;
  rpcConcurrency: number; scopeConcurrency: number; workerConcurrency: number;
  admissionPerScopePerSecond: number; queueWaitMs: number; maxReadAttempts: number;
  retryInitialMs: number; retryMaxMs: number; maxPayloadRefBytes: number;
  maxCheckpointBytes: number; heartbeatTimeoutMs: number; maxActivityAttempts: number;
  observationMaxAgeMs: number; inventoryLimit: number; credentialReloadMs: number
}>
export type Binding = Readonly<{
  installationId: Id; owner: Id; namespace: Id; role: Role; endpoint: string;
  serverName: string; credentialRef: Id; bindingRevision: number;
  allowedQueues: readonly Id[]; allowedHandlers: readonly Id[]; allowedSignals: readonly Id[];
  providerVersion: string; adapterVersion: string; mappingVersion: number;
  workerBuild?: Id; limits?: Partial<Limits>; ledgerRetentionPolicy?: Id;
  disclosurePolicy: Id; auditPolicy?: Id; presentationEnabled?: boolean
}>
export type RetryPolicy = Readonly<{
  maximumAttempts: number; initialBackoffMs: number; maximumBackoffMs: number; deadline: Instant
}>
export type Target = Readonly<{ handler: Id; queue: Id; payloadRef: Id;
  timeoutMs: number; retry?: RetryPolicy }>
export type Timing = Readonly<{ intervalMs: number; catchupMs: number;
  overlap: 'SKIP' | 'BUFFER_ONE'; offsetMs?: number; startAt?: Instant; endAt?: Instant }>
export type Command =
  | { kind: 'start'; target: Target }
  | { kind: 'schedule-create' | 'schedule-update'; target: Target; timing: Timing }
  | { kind: 'schedule-pause' | 'schedule-resume' | 'schedule-delete' }
  | { kind: 'signal'; runId: Id; signal: Id; payloadRef?: Id }
  | { kind: 'cancel'; runId: Id }
export type ErrorSuffix = 'invalid' | 'configuration-invalid' | 'unauthenticated' |
  'forbidden' | 'authority-unavailable' | 'conflict' | 'unsupported' | 'not-found' |
  'time-unavailable' | 'unavailable' | 'throttled' | 'uncertain' | 'worker-failed' |
  'incompatible' | 'internal'
export type Failure = Readonly<{ code: `temporal-gateway.${ErrorSuffix}`;
  messageKey: `temporal-gateway.${ErrorSuffix}`; retry: 'no' | 'conditional' | 'unknown' }>
export type Result<T> = { ok: true; value: T } | { ok: false; error: Failure }
export type ReceiptV1 = Readonly<{
  operationId: Id; correlation: Id; sourceRevision: number; adapterVersion: string;
  mappingVersion: number; recordedAt: Instant | null; reference?: Id; runId?: Id
} & ({ disposition: 'accepted'; code: 'accepted' } |
     { disposition: 'rejected' | 'unknown'; error: Failure })>
export type ProviderStatus = 'running' | 'completed' | 'failed' | 'cancelled' |
  'terminated' | 'timed-out' | 'continued-as-new' | 'active' | 'paused' | 'unknown'
export type ObservationV1 = Readonly<{
  state: 'observed' | 'absent' | 'unknown' | 'denied'; source: 'provider' | 'gateway';
  reference?: Id; runId?: Id; status?: ProviderStatus; providerVersion: string;
  adapterRevision: string; observedAt: Instant | null;
  coverage: 'complete' | 'partial' | 'unavailable'; freshness: 'fresh' | 'stale' | 'unknown'
}>
export type Health = Readonly<{ state: 'unconfigured' | 'configured' | 'connecting' |
  'ready' | 'degraded' | 'draining' | 'closed'; observedAt: Instant | null;
  compatible: boolean | null; reason?: Failure; bindingRevision: number }>
export type Entry = Readonly<{ reference: Id; status: ProviderStatus; runId?: Id }>
export type Queue = Readonly<{ name: Id; state: 'observed' | 'unknown';
  workflowPollers?: number; activityPollers?: number; observedAt: Instant | null }>
export type Inventory = Readonly<{ state: 'observed' | 'unknown';
  executions: readonly Entry[] | null; schedules: readonly Entry[] | null;
  coverage: 'first-page-only' | 'unavailable'; observedAt: Instant | null }>
export type Projection = Readonly<{ scope: ScopeV1; providerVersion: string;
  adapterRevision: string; asOf: Instant | null; from: Instant; to: Instant;
  coverage: 'partial' | 'complete' | 'unavailable'; observations: readonly ObservationV1[] }>
export type WorkerRegistrationV1 = Readonly<{ workerId: Id; queue: Id;
  bundleRef: Id; build: Id; workflows: readonly Id[]; activities: readonly Id[];
  concurrency?: number; startupTimeoutMs?: number; drainTimeoutMs?: number;
  heartbeatTimeoutMs?: number }>
export type Attempt = Readonly<{ workerId: Id; handler: Id; sourceRef: Id;
  runId: Id; attemptId: Id; attempt: number; deadline: Instant; checkpoint?: Id;
  cancellationSignal: AbortSignal; heartbeat(checkpoint: Id): Promise<Result<'observed' | 'unknown'>> }>
export type Handler = (attempt: Attempt) => Promise<Result<Id | null>>
export type WorkerObservation = Readonly<{ workerId: Id; state: 'registered' |
  'starting' | 'polling' | 'draining' | 'stopped' | 'failed'; observedAt: Instant | null;
  build: Id; credentialGeneration: number; incomplete: boolean; reason?: Failure }>
export type ClaimKey = Readonly<{ resource: Resource; operationId: Id }>
export type LedgerRecord = Readonly<{ key: ClaimKey; fingerprint: string;
  fingerprintVersion: number; sourceRevision: number; state: 'claimed' | 'submitting' |
  'accepted' | 'rejected' | 'unknown' | 'superseded'; claimedAt: Instant;
  recordedAt: Instant | null; receipt?: ReceiptV1; evidenceRefs: readonly Id[] }>
export type Claim =
  | { state: 'claimed'; fence: Id }
  | { state: 'pending' | 'conflict' }
  | { state: 'recorded'; receipt: ReceiptV1 }
export type Resolution = Readonly<{ outcome: 'accepted' | 'rejected' | 'superseded';
  evidenceRef: Id; reasonRef: Id; correctiveOperationId?: Id }>
export interface OperationLedgerV1 {
  claim(request: Request, fingerprint: string, fingerprintVersion: number,
    claimedAt: Instant): Promise<Claim>
  markSubmitting(key: ClaimKey, fence: Id, at: Instant): Promise<void>
  record(key: ClaimKey, fence: Id, receipt: ReceiptV1): Promise<void>
  get(key: ClaimKey): Promise<LedgerRecord | null>
  resolve(request: Request, key: ClaimKey, expectedFingerprint: string,
    resolution: Resolution, at: Instant): Promise<LedgerRecord>
}
export type Decision = { state: 'allowed' | 'denied' | 'unavailable' }
export type Permission = `temporal-gateway.${'binding.manage' | 'worker.manage' |
  'status.read' | 'inventory.read' | 'resource.read' | 'execution.start' |
  'execution.signal' | 'execution.cancel' | 'schedule.create' | 'schedule.update' |
  'schedule.control' | 'execution.reconcile' | 'execution.recover' | 'worker.execute'}`
export type Evidence = Readonly<{ eventId: Id; type: `temporal-gateway.${'binding.changed' | 'worker.lifecycle.changed' | 'access.denied' | 'schedule.controlled' | 'execution.controlled' | 'operation.reconciled' | 'operation.resolved' | 'recovery.cutover' | 'inventory.accessed'}`; actorRef: Id; permission: Permission; resource?: Resource; bindingRevision: number; operationId?: Id; correlation: Id; reasonRef?: Id; evidenceRef?: Id; at: Instant; previousState?: Id; nextState?: Id; disposition: ReceiptV1['disposition'] }>
export interface HostV1 {
  now(): Instant | null | Promise<Instant | null>
  authorise(permission: Permission, resource: Resource | null, request: Call): Promise<Decision>
  ledger?: OperationLedgerV1 // required for Writer
  auditGate?(permission: Permission, request: Call, resource: Resource | null): Promise<Decision>
  verifyResolution?(request: Request, key: ClaimKey, resolution: Resolution): Promise<Decision>
  normalise(errorCode: ErrorSuffix, correlation: Id): Failure | null
  evidence?(fact: Evidence): Promise<{ state: 'accepted' | 'pending' | 'refused' | 'unknown'; custodyRef?: Id }>
  diagnostic?(fact: Diagnostic): void
}
export type Diagnostic = Readonly<{ code: Id; severity: 'info' | 'warning' | 'error' | 'critical';
  correlation: Id; bindingRevision: number; adapterRevision: string;
  kind?: Command['kind']; resource?: Resource; at: Instant | null;
  disposition?: ReceiptV1['disposition']; error?: ErrorSuffix }>
export interface TechnicalProviderV1 {
  connect(binding: Binding, call: Call): Promise<Result<Health>>
  readiness(call: Call): Promise<Result<Health>>
  close(call: Call): Promise<Result<Health>>
  submit(reference: Id, command: Command, call: Call): Promise<
    { state: 'accepted'; runId?: Id } |
    { state: 'rejected'; error: Failure } | { state: 'unknown'; error: Failure }>
  observe(reference: Id, kind: Kind, runId: Id | undefined, call: Call): Promise<ObservationV1>
  inspectQueue(queue: Id, call: Call): Promise<Queue>
  listInventory(limit: number, call: Call): Promise<Inventory>
  registerWorker(registration: WorkerRegistrationV1, call: Call): Promise<Result<WorkerObservation>>
  startWorker(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
  drainWorker(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
  stopWorker(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
  getWorkerStatus(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
}
export interface GatewayV1 {
  connect(call: Call): Promise<Result<Health>>
  getReadiness(call: Call): Promise<Result<Health>>
  close(call: Call): Promise<Result<Health>>
  registerWorker(registration: WorkerRegistrationV1, call: Call): Promise<Result<WorkerObservation>>
  startWorker(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
  drainWorker(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
  stopWorker(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
  getWorkerStatus(workerId: Id, call: Call): Promise<Result<WorkerObservation>>
  startExecution(request: Request, target: Target): Promise<ReceiptV1>
  createSchedule(request: Request, target: Target, timing: Timing): Promise<ReceiptV1>
  updateSchedule(request: Request, target: Target, timing: Timing): Promise<ReceiptV1>
  pauseSchedule(request: Request): Promise<ReceiptV1>
  resumeSchedule(request: Request): Promise<ReceiptV1>
  deleteSchedule(request: Request): Promise<ReceiptV1>
  signalExecution(request: Request, runId: Id, signal: Id, payloadRef?: Id): Promise<ReceiptV1>
  cancelExecution(request: Request, runId: Id): Promise<ReceiptV1>
  getSchedule(request: Request): Promise<ObservationV1>
  getExecution(request: Request, runId?: Id): Promise<ObservationV1>
  getOperation(request: Request, key: ClaimKey): Promise<Result<LedgerRecord | null>>
  reconcileOperation(request: Request, key: ClaimKey, runId?: Id):
    Promise<Result<{ record: LedgerRecord | null; observation: ObservationV1 }>>
  resolveOperation(request: Request, key: ClaimKey, expectedFingerprint: string,
    resolution: Resolution): Promise<Result<LedgerRecord>>
  inspectQueue(queue: Id, call: Call): Promise<Result<Queue>>
  listInventory(call: Call): Promise<Result<Inventory>>
  readReportingSource(scope: ScopeV1, requests: readonly Request[],
    from: Instant, to: Instant, call: Call): Promise<Result<Projection>>
}
export type TemporalDescriptor = Readonly<{ owner: Id; role: Role; namespace: Id;
  address: string; serverName: string; caFile: string; certificateFile: string;
  keyFile: string; tokenFile: string }>
export type Compatibility = Readonly<{ installationId: Id; imageLockRevision: Id;
  serverVersion: string; imageIdentity: string; sdkVersion: string; nodeVersion: string;
  evidenceRef: Id; observedAt: Instant; validUntil: Instant;
  features: readonly ('execution' | 'interval-schedule' | 'signal' | 'cancel' | 'worker' | 'replay')[] }>
export type TrustedBundle = Readonly<{ bundleRef: Id; build: Id; queue: Id;
  workflowNames: readonly Id[]; activityHandlers: Readonly<Record<Id, Handler>> }>
export interface TemporalResourcesV1 {
  descriptor: TemporalDescriptor; compatibility: Compatibility;
  credentialDirectory: string; // trusted absolute protected directory; never browser input
  verifyCompatibility(binding: Binding, evidence: Compatibility, call: Call): Promise<Decision>
  resolveBundle(bundleRef: Id, build: Id): TrustedBundle | null
}
export function createTemporalProviderV1(binding: Binding, resources: TemporalResourcesV1): Result<TechnicalProviderV1>
export type ResourceContribution = Readonly<{ namespace: 'temporal-gateway'; version: 1;
  helpRoot: 'help/'; messagesRoot: 'i18n/'; defaultLocale: 'en-GB' }>
export function getResourceContribution(): ResourceContribution
export class GatewayInputError extends Error { readonly code: 'temporal-gateway.invalid' }
export function validateBinding(binding: Binding): Result<Readonly<Binding & { limits: Limits }>>
export function mapReference(resource: Resource, mappingVersion: number): Result<Id>
export function createGatewayV1(binding: Binding, host: HostV1,
  provider: TechnicalProviderV1): Result<GatewayV1>
export type OperationsSnapshot = Readonly<{ health: Health; namespace: Id;
  adapterRevision: string; observedAt: Instant | null; queue: Queue;
  inventory: Inventory; freshness: 'fresh' | 'stale' | 'unknown' }>
export function observeOperations(gateway: GatewayV1, queue: Id, call: Call): Promise<Result<OperationsSnapshot>>
export function getErrorDefinitions(): readonly Readonly<{
  suffix: ErrorSuffix; category: string; messageKey: string; retry: Failure['retry']
}>[]
```

Contract constraints: all calls are on trusted server composition, never accept a principal from browser input. Host binds the verified principal and policy to the instance/invocation (not a reusable boolean); null resource means exact bound deployment. Writer handles mutations/recovery; Reader exact reads and separately granted installation inventory; Worker lifecycle/handler execution only. Provider ports are trusted infrastructure adapters, never exposed to browser or arbitrary calls. Registration resolves immutable bundleRef against deployment allowlist; trusted provider dispatch invokes registered Handler only under worker.execute, checks the active attempt, authority and deadline before heartbeat. No arbitrary invocation of handler outside Worker. A provider's rejection state is allowed only on evidence of request-specific non-effect. Any unrecognised response or exception after possible effect yields unknown. Invalid runtime envelope without a valid operation identity cannot produce an attributable receipt; reject the mutation promise with GatewayInputError before admission (no provider/ledger effect). For attributable invalid intent return rejected ReceiptV1 with invalid Failure. No raw dependency exception crosses the public surface. A denial returns no reference or matching-status evidence. Scope qualifiers never grant rights. Ledger resolve is an atomic compare-and-set of current revision and fingerprint against the still-current resource fence, retaining every previous uncertain state and supplied evidence; the ledger never reveals its fence to a caller. get/reconcile/resolve require key.resource exactly equal to request.resource; separate current operationId on resolution, never reuse prior key. A supersession requires a fresh corrective operation ID and verified safe fencing; no replacement claim until the resolution is committed. VerifyResolution and applicable auditGate are mandatory before that action; if missing or unavailable refuse. Record errors do not release the fence. A duplicate recorded receipt reproduces original operation fact while returning only current authorised disclosure. Timeouts cap total queue, ledger, provider, retry and disclosure work; a timed-out local wait cannot cancel accepted work.

Mapping: existing v1 legacy uses `nl-v1-${kind}-${sha256(JSON.stringify([owner,tenant,resource]))}` in its isolated authorised installation namespace; preserve exact stored mappings. For new resources use mapping version 2, `nl-v2-${kind}-${sha256(UTF8(JSON.stringify([installationId,owner,scopeKind,tenantId-or-null,kind,resourceId])))}` with lower-case hex digest and validated ASCII fields. No mutable qualifiers in identity. Pure mapReference supports version 2; version 1 is resolved exclusively by the trusted previously stored legacy mapping via the legacy contract, not recomputed for a new installation scope. The target binding uses version 2 for new resources; migration retains the exact old mapping until the reviewed fenced cutover. No existing v1 consumer changes. Other versions reject. For target claims fingerprint version 2 hashes the canonical ordered JSON array of mappingVersion, reference, sourceRevision, command kind and explicitly normalised command values in declaration order (including absent optional fields as null; defaults applied); never include correlation, operation ID, credentials or raw payload bytes. Source references are non-secret tokens. Migration requires durable proof and a fence; existing references never silently remap. The exact provider wire semantics, settings bounds, state transitions, permissions, error definitions and qualification below are part of the target API. Canonical fingerprint command values are target handler, queue, payloadRef, timeoutMs, retry maximumAttempts/initialBackoffMs/maximumBackoffMs/deadline (null when absent), then timing intervalMs/catchupMs/overlap/offsetMs/startAt/endAt (null when absent); signal uses runId/signal/payloadRef; cancel uses runId; controls use no further values. JSON uses no whitespace; canonical UTC instants and validated safe integers are used. Do not treat a source revision or operation correlation as provider authority.

Minimal independent consumer (target-only, no framework, never used as production wiring without real accepted resources):

```ts
import { createGatewayV1, type Binding, type HostV1, type TechnicalProviderV1,
  type Request, type Target } from '@nuxt-layers/temporal-gateway/v1'
export async function dispatch(binding: Binding, host: HostV1,
  provider: TechnicalProviderV1, request: Request, target: Target) {
  const composed = createGatewayV1(binding, host, provider)
  if (!composed.ok) return composed
  const gateway = composed.value
  try {
    const connected = await gateway.connect(request)
    if (!connected.ok || connected.value.state !== 'ready') return connected
    return await gateway.startExecution(request, target)
  } finally { await gateway.close(request) }
}
```

Provider adapter configuration and registration are derived from the approved Infrastructure resource descriptor, not supplied by external callers. createTemporalProviderV1 validates descriptor and resource binding without connecting, then owns SDK connection, token reload, worker loading and wire mapping; no host SDK implementation is needed. The existing /temporal and /temporal/client factories remain legacy and not interchangeable. For H2 require exact owner, namespace, role, address, serverName and four filenames matching the protected Infrastructure descriptor; verify directory ownership/permissions and trust prior to reading credentials. Resolve credentialRef only against the bound protected resource, never arbitrary paths. Refresh token from that same resource, and require controlled restart for TLS key/certificate/CA changes. Verify actual server/image, SDK/Node and selected feature/replay compatibility using verifyCompatibility and current qualified time before admission; reject expired, mismatched or unsupported tuple. Compatibility is install-specific; only real accepted evidence permits operational activation. Worker factory resolves only a trusted immutable bundle tuple (bundleRef, build, queue), verifies all registered workflow/activity names uniquely and exact role/allowed queue, never imports a caller path or arbitrary code. Source handlers are supplied by the registered trusted bundle; Gateway owns SDK activity adapter and heartbeat/cancellation, source owns effects. Reader and Writer do not load Worker SDK. getResourceContribution returns the immutable declared namespace/version and two release roots; host's approved artefact contribution mechanism resolves and validates resources without manual per-topic registration, restricts help by current access and does not bundle protected topics or server SDK in browser. Missing optional Help does not prevent essential labels. The root directories and actual target exports are implementation deliverables, not current files. A target observation helper first obtains status.read and inventory.read in the same trusted Reader scope, returns a safe unavailable envelope for degraded provider reads and drops disclosures if final authority/time is lost. No snapshot from a different namespace is admissible. Evidence delivery is host-mediated; where policy mandates evidence, missing evidence port or a refused prerequisite blocks submission. Normalisation fallback is the generic unclassified public projection, while the source retains its original safe Failure and certainty; never convert generic error into acceptance.

For a long-lived service, compose once at startup and close on shutdown rather than per command. A controlled mock supplies isolated durable-claim semantics (including competing claims and post-submit record failure), current scoped decisions, qualified time, an independently scripted provider and known registrations. Script denied, unavailable, expired, malformed, duplicate, stale, timeout-before/after-effect, unknown, read partial and recovery cases. Never use a synthetic provider or an in-memory ledger in operational configuration. Assert that no provider call occurs on denial, unknown claim or missing assurance; retry only same scoped key under safe fence. No SDK structs, private imports, direct database operations or host-owned duplicate operation algorithm.

## 1. Purpose and ownership

**TG-01–TG-05.** Apply ADR-0015 (infrastructure integration libraries), ADR-0009 (headless and presentation separation), ADR-0012 (ports and composition), ADR-0016 (dependency boundaries), ADR-0019 (artefact classification), ADR-0022 (cohesive ownership), the applicable Architecture, Engineering, TypeScript Package, Composition, Security, Privacy, Identity and Access and Presentation standards, and the [Infrastructure specification](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/infrastructure/infrastructure/infrastructure-record.md). The adapter is technical, not a business capability, stateless library or separate network service.

Gateway owns SDK adaptation; connection and worker lifecycle; validated technical commands, observations and receipts; versioned identifier mapping; safe operation claiming, technical reconciliation rules, failure classification and diagnostic contributions. The host supplies a durable, scoped ledger resource through a public port; Gateway defines its technical semantics and invokes it, not a shared business schema. Source owners supply trusted registered handlers and own their business side effects. Gateway accepts authorised source intent, never determines the underlying eligibility or business result.

| Exclusion | Responsible owner |
| --- | --- |
| Due-time calculation, recurrence, missed occurrences, retries, occurrence/attempt ownership and execution policy | Scheduler |
| Human approval and sign-off; business stage advancement; work completion | Workflow; Process; Task and originating artefacts |
| Event custody, delivery and replay | Message Queue; event source owners own event definitions and outboxes. MQ has no Temporal dependency |
| Membership, identity, grants, sessions, authentication assurance, policy and legal eligibility | IAM suite and designated policy, Privacy and Legal Compliance owners |
| Temporal deployment, namespace allocation, persistence, security rotation, backup/restore, raw Temporal Web UI and capacity | Infrastructure and Domain 1 operator; host binds permitted resources |
| Diagnostic custody, accountable evidence, reports, alerts, telemetry, settings and time interpretation | Logging, Audit, Reporting, Notifications, Observability, Configuration and Clock respectively |
| Product-specific composition, navigation, route placement and source-owned workflow implementation | Host and respective source owners |

A headless Reader inspects technical observations; a Writer submits commands and reconciles; a Worker runs trusted registered workflow and activity code. A deployment may select one or several roles with separate credentials. The optional workspace uses Reader only; no general SDK, provider administration, SQL, arbitrary network access, business UI or generic gateway routes. The headless package is independently consumable without Nuxt, Nitro, Vue or a capability manifest. A real secured Temporal service and qualified time are required for provider operations. There is no substitute execution engine, and no transparent switch to another provider.

## 2. Functional design and lifecycle

### TG-01 — Technical execution and schedule adaptation

Each operation begins with validation of the typed intent, current trusted authority, qualified time, selected binding, registered target and deadline. The adapter derives a collision-resistant provider identifier from a canonical, versioned encoding of installation-local owner, scope, resource kind and opaque source ID; never include names, personal data or secrets. The mapping is stable across retries, restarts and compatible upgrades, distinct for schedules and executions and across scopes. Existing mappings remain resolvable; an incompatible mapping is a fenced migration, not a silent remap. Distinguish workflow identity from individual run identity. Bind an exact run for signals and cancellation when multiple runs could match; never redirect an old request to a newer run. Provider identifiers, queue names and namespace claims confer no authority.

| Function | Required behaviour and completion |
| --- | --- |
| Start execution | Resolve registered workflow, queue and bounded source reference. Start with stable workflow ID, explicit reject-duplicate/reject-conflicting-open policy and supplied finite execution timeout; disable automatic whole-workflow retries unless the source explicitly supplies a supported policy. A duplicate is not permission to adopt an unrelated run. Return technical acceptance and run reference when known. |
| Create technical schedule | Accept already interpreted positive whole-second interval, optional whole-second epoch offset, inclusive start and provider-defined end boundary expressed as UTC whole-second instants, explicit catch-up and overlap policy; validate ordering and supported representation. Create paused, return observed/acknowledged identity. No automatic start on creation. |
| Update schedule | Claim expected source revision; replace validated timing/target atomically at provider where supported; preserve pause state. Refuse unrepresentable or conflicting changes, including out-of-band provider changes identified by evidence. Never delete and recreate as an update. |
| Pause, resume, delete schedule | Pause prevents new scheduled actions subject to already dispatched work; resume enables future provider actions under supplied catch-up/overlap, not an implicit business redrive; delete removes future technical scheduling only. None cancels existing executions. Reconcile uncertainty before subsequent conflicting commands. Provider auto-expiry is a qualified observation, not business retirement. |
| Signal and cancel | Use a registered signal and source-owned opaque reference or an exact execution cancellation intent. Signals are asynchronous requests, not processing receipts; cancellation is cooperative, not termination, rollback or proof of no further effects. Closed, absent, incompatible and uncertain runs remain distinct. |
| Inspect and reconcile | Read only the authorised mapped reference; obtain provider state, correlation, run identity where available and timestamp/coverage. Reconcile with the ledger and source evidence as described below; never infer acceptance from visibility alone or rejection from absence. |

Support interval timing only in the native schedule interface: offsets are non-negative and less than interval; boundaries use canonical RFC 3339 UTC with .000Z; SKIP and BUFFER_ONE are the only overlap policies, explicitly supplied (default SKIP for compatible legacy callers). A catch-up window is explicit and finite; report actual provider minimums or refuse unsupported zero/precision/range, never round or silently alter. Scheduler interprets calendar, time-zone and DST semantics and can dispatch individual due occurrences through start; no cron/calendar parser, backfill, destructive overlap, force termination, arbitrary workflow queries, reset or raw history access. Provider schedule actions may repeat, be delayed, buffered or skipped; the owner validates each occurrence and fences business effects. A paused schedule may still have in-flight work. Temporal may replay workflow code; workflow logic must be deterministic and side effects delegated to registered activities. Technical retry parameters cannot supersede the owner's attempt budget or deadline.

### TG-02 — Durable technical claims and outcome certainty

For every mutation, claim the operation through a durable OperationLedger before submission. Claim keys bind installation, owner, tenant or explicit installation scope, resource kind/ID and operation ID; a canonical fingerprint includes command kind, target, revision, run selection and normalised parameters. No secret or raw payload in the fingerprint input. The ledger atomically establishes the resource mutation fence, compares current source revision and fingerprint, and returns claimed, pending, recorded or conflict. Same key and fingerprint returns the existing receipt only after fresh authority; different intent under the same key rejects. A competing mutation or stale revision rejects. An unknown ledger claim is itself uncertain; do not call Temporal until an exclusive claim is established.

Claimed → submitting → accepted/rejected/unknown. A claim is durable before any provider mutation. Receipt recording is atomic with claim transition and checks the claim fence; failure to record after a possibly executed mutation returns unknown and preserves the pending fence. A definitive pre-submission rejection may close the claim without provider effect. The caller sees only a safe receipt, never a claim token. A timeout, cancelled client wait, dropped connection, crash or malformed response after possible submission gives unknown. A provider acknowledgement is accepted, not proof of worker completion, business transaction or cancellation. A definitive provider rejection must establish that the particular request had no effect. Technical retries are bounded, only for reads or provably safe repetition under the same identity and fence; do not automatically repeat a signal or other ambiguous mutation. Native SDK retries must obey the same policy and the overall deadline. Never reclaim pending claims by age, process restart or absent visibility results.

Reconciliation reads the ledger, verifies current permission and mapping, then obtains a fresh exact provider observation. A receipt may be qualified by operation-specific evidence (for example a known exact start identity plus correlated provider acknowledgement); a running or closed execution alone is not proof of a particular signal/cancel, and absence after retention is not proof of non-submission. If the evidence cannot identify the operation, retain unknown and block conflicting writes. Only an authorised source owner, applying its procedure and verified evidence, can direct the ledger to resolve the fence as accepted, definitively rejected or explicitly superseded by a safe corrective intent. Supersession retains the previous uncertainty, requires current revision, reason, evidence reference and mandatory Audit where applicable; it cannot assert false success or reuse a conflicting key. Recovery is replay-safe and retains history; no admin force-success control. Source owners independently reconcile business transactions and idempotency, including an activity that crashed after committing its effect.

### TG-04 — Connections, workers, recovery and limits

A client progresses unconfigured → configured → connecting → ready/degraded → draining → closed. A compatible, authenticated, namespace-scoped RPC with qualified time demonstrates client readiness; cached configuration, process liveness and provider container health do not. Incompatible configuration is rejected before connection; transient failures degrade only the affected binding. Reconnect with bounded delay and jitter while still authorised; a closed instance rejects new work. Shutdown stops admission, waits boundedly for in-flight calls, qualifies uncertain results and releases connections; it does not cancel durable provider work.

Worker registration binds owner, namespace, permitted queue, unique named workflow/activity handlers, trusted bundle identity and build revision, timeouts and concurrency. Registration validates compatible code and deployment; no caller-supplied file path, executable code, dynamic module or arbitrary handler. A worker progresses registered → starting → polling → draining → stopped or failed; startup needs valid binding, time, compatible registration and a bounded provider-authentication and polling observation. Local polling state is not proof of provider liveness. Start/drain/stop are serialised per worker instance; repeated identical lifecycle requests return current state. Drain stops taking new work, allows active attempts their bounded grace period and then stops the local poller, exposing incomplete work/uncertain shutdown. Durable execution may continue on compatible workers; never report forced cancellation or success on drain timeout.

Each activity attempt receives the source reference, exact run/attempt identity, registered handler, bounded attempt number and deadline, previous safe heartbeat checkpoint and cancellation signal. The handler checks current source eligibility and commits only idempotent or fenced effects in its own store. Heartbeat sends a bounded checkpoint; it does not establish durable custody until observed. Honour cancellation cooperatively and stop unsafe work when permission, credential or time assurance is lost. Worker retries, heartbeat and execution timeouts respect the source's bounded policy; retry exhaustion and interrupted attempts are visible technical facts. No automatic business compensation. Token renewal uses the scoped Infrastructure resource; reload within configured bounds without exposing credentials, refuse expired/unqualified credentials and drain/fail closed if renewal fails. Certificate/trust change requires reviewed rotation and controlled restart; never use plaintext or trust-all fallback.

Recovery after provider, ledger, worker or host outage starts by fencing old writers, checking binding/versions/qualified time, inspecting pending claims and exact provider identities, and re-establishing source-side eligibility. Preserve the old store and uncertainty during restoration. Independent provider and application backups do not imply a common transaction point; reconcile their different cut-offs before enabling writes or workers. Infrastructure restores only to an isolated target, approves promotion, checks credentials, namespace and persistence; sources reconcile revoked authority, retention and committed effects. No direct Temporal database access, automatic promotion or rollback. A provider/namespace/build migration requires compatible replay or an explicit drained/fenced cutover with retained mappings, independent recovery evidence and owner-approved revision; do not move an active run by copying its identifier. Retain old compatible worker versions until their pinned runs are drained or safely migrated. Reject unsupported features, incompatible SDK/server or replay versions before enabling affected work.

All commands and observations are bounded. Defaults and permitted ranges are in §5. Limit concurrent RPCs and per-scope admission independently; reject over capacity with safe throttling, never discard accepted work. Fair scheduling and reserved worker capacity prevent one tenant or source consuming another's allocation. Separate deployments/queues for workloads requiring stronger isolation; namespace or queue is not permission. Scale stateless clients and compatible pollers horizontally while retaining a single durable fence per resource. Apply monotonic elapsed time to local timeouts, qualified Clock instants to deadlines, freshness and credential validity, and preserve provider timestamps as provider facts. No local wall-clock fallback. Missing time before mutation refuses access; after possible submission preserves unknown. No time-zone calculation in Gateway.

### Information and retention

There is no Gateway-owned durable business schema, general registry, outbox or private provider database. Gateway owns the logical technical value models in §3 and transient client/worker state. Temporal owns its provider history, visibility and execution state; the source or host owns the durable ledger storage resource and its migration, backup and retention, according to the contract below. No arbitrary cross-owner joins or private schema access. A ledger partition must have atomic conditional mutation, unique operation keys, persistent resource fences and revision checks; an in-memory ledger is synthetic-only. The ledger model includes scope, resource kind, key, fingerprint and version, source revision, fence, state, receipt (optional until known), claimed/recorded qualified time (optional only for an uncertain final observation), evidence and disposition references (optional). Fingerprint and claim identity immutable; receipt corrections append evidence and retain prior uncertainty. Only the matching current fence can record or release; no foreign writes. The source/host assigns retention with lawful constraints before activation; retain unresolved claims and mapping evidence until safe resolution, and resolved claims at least through the maximum authorised replay, provider history and recovery window. Do not purge a fence while delayed execution/replay remains possible. Restrict or erase eligible ledger material under owner policy and holds; irreversible identifiers and provider histories cannot be promised erased until the relevant provider and backup lifecycle confirm disposition. Record caused persistence in STORAGE-REGISTER.md where required.

Technical observations are derived, not an authoritative business read model. Each has explicit coverage, provider/adapter revision and as-of time. No general Search index, persistent local cache, cached permission, exported raw history, generic import or Gateway-owned report store. Static immutable handler metadata may be retained per deployment revision; invalidate on replacement. Do not cache provider status for decisions. Reporting may obtain bounded safe observations through the public source interface; aggregate only authorised observations, separately count unique executions, runs and attempts, report denominators, sample coverage and time periods, distinguish poller counts from live workers, and never convert missing data to zero. Historical trends and report exports belong to Reporting; source-owned history stays with the owner. No claim of complete counts from a first page.

## 3. Public interfaces

### Common models

The concrete target TypeScript interfaces above implement these models. Use immutable bounded inputs and results; validate runtime shape, unknown fields, enums, identifier syntax and relationships before external access. Unless marked optional, fields are required and singular. IDs are opaque non-secret ASCII tokens 1–128 characters, start alphanumeric, allow letters, digits, underscore, dot, colon and hyphen; owner and handler names additionally use registered canonical names. Provider UUID run IDs are validated in their canonical form. Source revisions are positive safe integers. Instant is a canonical UTC RFC 3339 value, millisecond precision except whole-second provider timing; durations are positive integer milliseconds except offset and catch-up where supported zero is explicit. No arbitrary objects, provider metadata, unbounded arrays, raw exception or SDK type is a public contract.

| Model | Fields and meaning |
| --- | --- |
| Binding | Installation ID, owner artefact, permitted namespace and role, allowed queue/handler/signal sets, provider/adapter/build versions, binding revision, credential reference and limits; trusted deployment, secrets server-only; immutable per active revision. |
| Scope and context | Installation ID, owner, scope kind (installation or tenant; tenantId required only for tenant), resourceId, resource kind, sourceRevision, operationId, correlation; optional organisation/group/account/subject qualifiers validated by the source, not permission. Trusted principal and current access decision supplied through host boundary; deadline for mutations; no browser-supplied authority. |
| Technical target | Handler, queue, opaque payloadRef, execution timeout; optional bounded technical retry policy (maximum attempts, initial/max backoff, deadline); registered names and compatible binding, no raw confidential payload. |
| Schedule timing | intervalMs, catchupMs, overlap (SKIP/BUFFER_ONE), optional offsetMs, startAt, endAt; whole-second representation and §2 constraints. |
| Command | Discriminated kind with only applicable fields; context plus target/timing for create/update/start, exact runRef for signal/cancel when needed, registered signal and optional opaque payloadRef for signal; lifecycle commands use worker/binding reference. |
| Receipt | operationId, correlation, sourceRevision, adapter/mapping version, disposition accepted/rejected/unknown, safe code/message reference; provider reference and runId optional when not known or not authorised, qualified recordedAt optional if time unavailable. Receipt never includes a business outcome. |
| Observation | Source (provider or gateway), state observed/absent/unknown/denied, safe scoped reference where authorised, optional runId and provider status, provider version, adapter revision, observedAt (null if unavailable), coverage complete/partial/unavailable, freshness fresh/stale/unknown. Observed provider state may be running, completed, failed, cancelled, terminated, timed-out, continued-as-new or unknown; schedule active/paused/absent/unknown; unsupported status maps to unknown. No inference from status to business result. |
| Worker registration/attempt | Binding, workerId, queue, trusted bundle/build, handler and activity names, concurrency, startup/drain/heartbeat limits; attempt includes exact runRef, sourceRef, attempt number, deadline, optional previous checkpoint, cancellation signal and heartbeat function. Checkpoint is an opaque reference by default; bounded protected data only under approved codec. |
| Health/queue/inventory | Binding/worker state, observation time, compatibility and reason code, queue name and optional workflow/activity poller counts, optional lists of reference/status/runId, coverage first-page-only or unavailable for namespace inventory. Counts non-negative and qualified; unavailable lists null, not empty. |
| Source projection | Safe observations with scope, source/version, asOf, window and coverage; optional permitted counts, elapsed duration or attempt count and denominator only where measured; no payload or raw history. |

### Typed operations and transport

All provider and ledger I/O is asynchronous and bounded by caller and deployment deadlines. Return explicit result/receipt/observation; never expose thrown SDK errors. A caller may stop waiting without cancelling the provider operation. Pure validation/mapping and error definition access are synchronous, deterministic and bounded. The headless public contract documents actual compiled entry points, shape compatibility and a complete independent consumer example. Permissions below are literal permissions under prefix temporal-gateway; scope and enforcement in §4. All supplied identifiers are independently validated.

| Typed operation | HTTP method and path | Permission | Input → output |
| --- | --- | --- | --- |
| validateBinding / mapReference | None | binding.manage / appropriate resource permission | Binding or trusted scope/kind → validated binding or deterministic reference / safe error |
| connect / getReadiness / close | None | binding.manage / status.read / binding.manage | Binding, deadline → lifecycle receipt or qualified readiness |
| registerWorker / startWorker / drainWorker / stopWorker | None | worker.manage | Registration or exact worker reference, revision and deadline → lifecycle receipt |
| getWorkerStatus | None | status.read | Exact worker or bound deployment → qualified local/provider observations |
| startExecution | None | execution.start | Context, target → receipt |
| createSchedule / updateSchedule | None | schedule.create / schedule.update | Context, target, timing → receipt |
| pauseSchedule / resumeSchedule / deleteSchedule | None | schedule.control | Context and mapped schedule reference → receipt |
| signalExecution / cancelExecution | None | execution.signal / execution.cancel | Context, exact run, registered signal/reference if applicable → receipt |
| getSchedule / getExecution | None | resource.read | Trusted context and mapped kind/run → observation |
| getOperation / reconcileOperation | None | resource.read / execution.reconcile | Current context, operation key, kind/run → ledger receipt and qualified evidence; reconcile does not itself assert business result |
| resolveOperation | None | execution.recover | Current context, operation key/fence, qualified source evidence, reason and permitted resolution → retained receipt/disposition; refuse unsafe evidence |
| inspectQueue / listInventory | None | inventory.read | Authorised installation-wide Reader binding/queue → bounded observations; no tenant-wide namespace enumeration |
| readReportingSource | None | status.read plus resource.read or inventory.read as applicable | Scope, bounded selected references/period → safe source projection |
| invokeActivity / heartbeat | None | worker.execute | Trusted provider invocation or checkpoint for active attempt → handler outcome / technical heartbeat acknowledgement or unknown |
| observeOperations | GET /api/temporal-operations (representative host route only) | status.read and inventory.read | No browser scope or binding selector; host-authorised Reader context → safe operations snapshot |
| getErrorDefinitions / presentation and resource contributions | None | Public definitions; authorised presentation/resources | Version → static definitions, optional embeddable workspace, help and messages |

The optional HTTP mapping is a host-owned protected read endpoint using the artefact-owned typed server helper; no additional gateway network service or mutation API. Host routes may vary; document mapping in the public contract. Authenticate and resolve effective scope before calling; 200 for authorised qualified snapshot (including degraded/partial), 400 invalid query, 401 unauthenticated, 403 forbidden, 429 throttled, 503 when no safe observation envelope can be produced. No unauthorised distinction of resource existence; no-store, no shared caches, no client-supplied scope/namespace/queue/endpoint, no credentials or diagnostic view. No mutation over GET. Source-owned mutation APIs must enforce the same required procedures, policy, revision and idempotency as their typed operations; direct invocation cannot bypass them.

Exact resource queries are preferred. Installation inventory is limited to at most 50 executions and 50 schedules per observation and the configured queue's poller counts, no arbitrary query DSL or unbounded visibility scan. First-page coverage is explicit even when short; no promise of completeness, global sorting or pagination. Display filter/sort applies only to the returned authorised sample. A tenant/resource-scoped consumer receives exact mapped observations, never namespace-wide raw inventory; no unfiltered count side channels. Reporting selection accepts at most 50 known references per request, each authorised; larger jobs are caller-managed in bounded batches, with no cross-snapshot atomicity. No bulk mutations; callers submit separately keyed commands and receive per-command certainty. No import/export of provider histories or proprietary SDK objects; portable JSON-compatible safe receipts/projections through typed contracts, Reporting owns report exports.

### Stable error catalogue

Gateway owns the definitions; consume Error Normalisation's schema 1, with safe stable code and message key temporal-gateway.<suffix>, explicit category and retry qualification. Existing short receipt codes remain compatible mappings, not contradictory outcomes. For errors before submission return rejected where known; possible submission or failed receipt recording always unknown, irrespective of category. Default public projection generic unless the source approves mapped code; no raw provider message, stack, credential, payload, cause or personal parameter. Diagnostic correlation only with separate approval. Unknown/malformed input to normalisation yields safe unclassified fallback; do not recurse or change certainty. Retry guidance is advisory, never authority.

| Suffix | Category | Condition and retry |
| --- | --- | --- |
| invalid | invalid | Malformed input, scope, identifier, deadline or timing; no, correct request |
| configuration-invalid | invalid | Missing/invalid binding, registration, limits or settings; no until corrected |
| unauthenticated | unauthenticated | Provider/caller identity or credential invalid/expired; no until renewed |
| forbidden | forbidden | Scope, role, assurance or procedure denied; no; conceal existence |
| authority-unavailable | unavailable | Current decision or required evidence unavailable before access; conditional after restoration |
| conflict | conflict | Stale revision, conflicting claim, mapping, run or provider change; no blind retry; reconcile |
| unsupported | invalid | Unsupported operation/timing/feature/version/handler; no until supported binding |
| not-found | not_found | Authorised exact reference absent in observation; conditional; not proof of non-submission |
| time-unavailable | unavailable | Qualified time absent, stale or invalid; conditional after restoration |
| unavailable | unavailable | Provider/connection/ledger unavailable before effect established; conditional only if safe |
| throttled | throttled | Admission or provider capacity reached; conditional, bounded backoff |
| uncertain | unavailable | Possible submission, ambiguous result, failed record, timeout after submission or inconsistent evidence; unknown, reconcile |
| worker-failed | internal | Startup, handler/poller failure or incomplete shutdown; conditional only after reconciliation |
| incompatible | conflict | SDK/server/build/replay/mapping incompatibility; no until reviewed correction |
| internal | internal | Unexpected/malformed dependency result; unknown unless pre-submission rejection established |

Code accepted is a successful technical acknowledgement, not an error. Distinguish invalid/missing scope from genuine absent observation only to authorised recipients. Safe message parameters are approved field names, integer limit/retry duration or opaque permitted references; no provider text. HTTP formatting if used follows RFC 9457 and the governing normalisation contract.

## 4. Roles, permissions and data protection

Installation scope is explicit and local to one independent installation; never invent a tenant. Tenant scope binds current tenant and source resource, and optional group/organisation/personal ownership comes from that source's authority. No Gateway accounts, group registry, hierarchy, permissions store or cross-tenant inheritance. Public business users never access this technical adapter directly; concurrent sessions and background service identities are independently scoped. A service identity cannot inherit a human session or substitute its namespace for authority.

Every protected call verifies current host-supplied server authority for actor, action, exact resource and active context; the source owner establishes the decision through IAM and applicable policy/procedure before invocation. The bound access-decision port must obtain a current resource-aware decision for each invocation; no cached approval or stale session. Gateway validates bound caller/role, scope, handler and revision and refuses absent, invalid, denied or unavailable authority before provider access. Recheck immediately before submission or disclosure if prior work delayed it; revocation prevents new work/disclosure, not an assertion that already accepted provider work stopped. Worker handlers recheck source eligibility before effects; provider callback, signal, credential or technical acknowledgement grants no business authority.

| Literal permission (prefix temporal-gateway.) | Scope and conditions |
| --- | --- |
| binding.manage, worker.manage | Individually assigned to bound deployment/service authority; human changes in Gateway require explicit Domain 2 deployment authority; Domain 1 native provider administration remains separate, current approved procedure and audit |
| status.read | Bound deployment, resource or authorised installation readiness, redacted only |
| inventory.read | Explicit installation-wide namespace inventory grant; no tenant/group inheritance, separate Reader role |
| resource.read | Exact authorised owner resource in effective scope; no arbitrary history |
| execution.start, execution.signal, execution.cancel | Separate source/service grants, exact resource, current source eligibility and revision |
| schedule.create, schedule.update, schedule.control | Separate source/service grants, exact schedule scope, current revision and source policy |
| execution.reconcile, execution.recover | Separate read/recovery grants; recovery resolution needs source authority, reason, evidence and required procedure |
| worker.execute | Non-human scoped worker identity and named handler only; no human or browser invocation |

Domain 1 operates Infrastructure and native read-only provider UI independently of application IAM; it confers no source-domain data right. Domain 2 may use the application technical workspace only under explicit grants; Domain 3 uses owning artefact interfaces and receives only authorised exact technical facts where needed. Cross-tenant access requires separately established authority for every target; namespace-wide inventory requires explicit installation-wide permission and contains only redacted technical identifiers. No tenant-scoped visibility filtering after returning unrestricted inventory. Human privileged administration requires phishing-resistant MFA and fresh step-up (maximum five minutes for a sensitive change/recovery, or stricter governing policy); service workloads require scoped mTLS and current signed credentials, not interactive MFA. Risk-selected procedures and mandatory audit gates are source/host-owned under ADR-0018.

Encrypt transport using reviewed mutual TLS and namespace-scoped signed credentials; validate trust, identity, role, expiry, rotation and intended endpoint. Only approved endpoints/namespace/queue/handler allowlists; no arbitrary browser URL/path, SSRF, unsafe SDK operation or private database access. Separate Reader, Writer and Worker credential custody, least privilege and independent installation networks; no bootstrap or operator keys, no credentials in browser, source control, logs or receipts. Use opaque payload references; if approved protected data/checkpoints are indispensable, host supplies a reviewed encryption codec and lawful retention policy, no plaintext history/search attributes or broad payload inspection. Validate and bound data before serialization and after decode; reject untrusted dynamic code. Apply rate limits and safe redaction even on denial. Preserve no personal data in identifiers, diagnostic labels or provider-visible attributes. UK GDPR/Data Protection Act as applicable, approved ICO and NCSC guidance and source privacy/legal decisions govern purpose, rights, holds, residency and retention; Gateway does not decide lawful basis. Declared references and actual deployment controls are required before processing protected data.

### Diagnostic and accountable evidence

Emit bounded source facts through host-composed ports, not a parallel logging, audit or telemetry service. Diagnostic event namespace temporal-gateway; literal suffixes and severities: binding-ready (info), binding-degraded (warning), binding-rejected (error), credential-renewal-failed (error), authority-denied (warning), authority-unavailable (error), command-rejected (warning), command-accepted (info), operation-unknown (error), ledger-conflict (warning), ledger-unavailable (error), worker-started (info), worker-draining (info), worker-stopped (info), worker-failed (error), observation-partial (warning), reconciliation-observed (info), recovery-blocked (error), capacity-reached (warning), incompatible (error). Escalate confirmed isolation/security compromise to critical through host policy. Each includes code, severity, permitted owner/binding/resource scope, operation kind, safe correlation, adapter/binding revision, outcome certainty, qualified time or explicit unknown and safe error code; no payload, token, raw stack, actor PII or unrestricted provider IDs. Sampling of routine success must not suppress material failure or mandatory evidence. Logging owns intake, custody, retention and retrieval; outage yields bounded safe local health and does not rewrite provider results or recursively log.

Source/host accountable evidence vocabulary temporal-gateway.binding.changed, worker.lifecycle.changed, access.denied, schedule.controlled, execution.controlled, operation.reconciled, operation.resolved, recovery.cutover and inventory.accessed (risk-selected protected inventory). Include stable event ID, trusted actor/service ref, permission/action, scoped resource and revision, operation/correlation, reason/evidence references where applicable, qualified timestamp, prior/new technical state and outcome certainty. The source asserts the action and maintains required durable evidence/outbox; Audit owns intake, integrity and custody receipt. Where applicable policy requires prior audit intake/procedure, refuse before submission if it is not established; after possible provider effect preserve unknown or accepted as supported, retain outstanding evidence, block further affected protected changes until recovered. No Audit receipt implies execution success. No ordinary polling audit by default. No business event publication/subscription or Message Queue dependency; diagnostics and evidence are bounded public source contributions to their respective owners.

## 5. Dependencies and composition

### Required and conditional public contracts

| Provider / resource | Scope and behaviour |
| --- | --- |
| Clock current-time, qualified Infrastructure UTC | Mandatory for every real provider role. Host supplies the qualified current-time port, synchronous or asynchronous, or null when unavailable. Validate value and source assurance; no implicit system wall clock, NTP or fallback. Use the independent Clock core with approved immutable deployment values; its time path must not depend on Gateway, Scheduler, Help or governed-settings availability. Authorisation's selected decision path must likewise remain independent of Gateway. |
| Secured Temporal and role-specific binding | Mandatory for selected role; Infrastructure owns catalogue, server, private persistence, namespace/credential allocation and recovery. Verify exact compatible SDK/server and permissions; no synthetic substitute in operational mode. |
| Durable OperationLedger | Mandatory for Writer mutations and recovery; host/source supplies the scoped durable resource under §2, Gateway owns the algorithm and public ledger contract. Reader and Worker lifecycle do not require a Writer ledger unless they submit commands. No shared business database or private Temporal-store access. |
| Authorisation access-decision, trusted host identity and source policy | Mandatory for protected calls, through the bound host authorisation port. The port obtains a current resource-aware decision from the designated Authorisation contract for the exact invocation; Gateway validates the trusted scope and decision, not an independent IAM policy. Source eligibility and required procedures remain source-owned. No provider operation on absent authority. |
| Error Normalisation normalise-error | Required source-code mapping and safe projection; host-composed pure call, conservative generic fallback on unexpected failure without changing effect or introducing another normaliser. |
| Configuration | Host resolves approved binding values and provides immutable effective revision; governed changes, where selected, use Configuration's public setting-declaration/effective-settings/change authority in the host, not a live dependency for each provider call. Invalid/unavailable required new values refuse activation; last known valid binding only while still authorised and not expired/revoked. |
| UI component-library and Theme Manager effective-theme | Required for enabled optional Nuxt workspace; no dependency in headless mode; missing either makes workspace unavailable, not a substitute GUI. |
| Logging, Audit, Observability, Reporting, Notifications | Source/host mediated diagnostic/evidence/projection exchanges; separate consumer authority, no waiting cycle. Mandatory source audit prerequisite enforced as §4; optional diagnostic/report/alert outage does not stop independent safe execution. No default alert recipient. |
| Privacy, Legal Compliance, Help, i18n/localisation | Source/host supplies applicable qualified constraints and resolves resource contributions; missing required protection refuses affected processing, optional Help absence does not prevent essential instructions. No content translation or generic external Integrations connector needed for this fixed infrastructure adapter. |

Scheduler consumes connection/worker lifecycle and execution-port only in its selected Temporal mode, preserving its PostgreSQL alternative as a separately selected provider, not runtime fallback. Workflow may consume technical facts only through an authorised scheduling arrangement; Process's current design explicitly excludes direct Gateway consumption. Neither uses Gateway for decisions or advancement. Handler invocation and evidence exchange do not transfer ownership or require Gateway to call a waiting source command to finish the original submission. Source-owned durable ledger operations are isolated storage transactions, not calls back into Scheduler dispatch. Apply FAC-10: the selected contract graph and startup/wait paths must be acyclic. In particular the current inventory permits a conditional path Clock → Configuration → Audit → Legal Compliance → Caching → Logging → Observability → Help → Localisation → Scheduler → Gateway. That combination cannot be selected for the Gateway time path; require Clock's independent current-time mode and no cyclic selected contract graph. A live governed configuration path that cannot meet this rule is unavailable for that composition; do not remove or relabel the real Clock requirement or bypass required controls. A platform-wide resolution of conflicting optional combinations is outside this adapter's ownership.

### Settings and resource binding

Immutable settings supplied by the trusted installation operator/host under the prefix temporalGateway. Required values have no invented default. Scope is installation and explicit owner/role binding, with optional tighter per-scope admission limits; no tenant credential override or arbitrary endpoint inheritance. Configuration validates approved governed values before host activation; Gateway validates the complete effective revision against provider capabilities at runtime. Secret references resolve server-side only, never in public configuration or diagnostics. Current approved installation limits take precedence over source requests; source may tighten, never widen. Settings changes affecting identity, mapping, credentials or handler versions require new binding and fenced drain/cutover; do not mutate an in-use binding. Safe limits may change at an authorised revision boundary; lower capacity prevents new admission without dropping existing accepted work. Missing or invalid required settings refuse affected role; protected old binding cannot survive revoked credentials or assurance.

| Setting | Type, default and constraints |
| --- | --- |
| installationId, owner, namespace, role, endpoint, serverName, credentialRef, bindingRevision | Required opaque IDs/role Reader, Writer or Worker, approved TLS endpoint/trust identity, secret handle, positive revision; exact Infrastructure contract, no wildcard or plaintext |
| allowedQueues, allowedHandlers, allowedSignals | Explicit bounded sets, each at most 128 registered names; required for operations that use them; no implicit allow-all |
| providerVersion, adapterVersion, mappingVersion, workerBuild | Approved compatible release/revision and positive mapping version; workerBuild required for Worker; no inferred compatibility |
| rpcTimeoutMs, startupTimeoutMs, drainTimeoutMs | 10,000 (1,000–30,000), 30,000 (1,000–120,000), 60,000 (1,000–300,000); respect shorter caller deadline |
| rpcConcurrency, scopeConcurrency, workerConcurrency | 32 (1–256), 8 (1–64 and no more than total), 8 (1–128 per worker); workload capacity approved by operator |
| admissionPerScopePerSecond, queueWaitMs | 20 (1–200), 1,000 (0–5,000); no unbounded queue; reserve capacity for recovery |
| maxReadAttempts, retryInitialMs, retryMaxMs | 3 (1–5), 100 (10–1,000), 1,000 (100–5,000; at least initial); jittered within deadline, never unsafe mutation retry |
| executionTimeoutMs, intervalMs, catchupMs, offsetMs | Source-supplied finite execution timeout 1,000–86,400,000; interval 1,000–31,536,000,000 in whole seconds; catch-up 0–604,800,000 whole seconds subject to provider validity; offset optional below interval |
| maxPayloadRefBytes, maxCheckpointBytes | 128 (1–128), 16,384 (1–65,536); opaque reference default, protected checkpoint only by approved codec |
| heartbeatTimeoutMs, maxActivityAttempts | 30,000 (1,000–300,000), 3 (1–5); source may tighten, require heartbeat interval less than timeout; no retry beyond source deadline/budget |
| observationMaxAgeMs, inventoryLimit | 30,000 (1,000–120,000), 50 (1–50 per kind); label stale, do not use stale evidence for recovery |
| credentialReloadMs | 30,000 (1,000–60,000), additionally before credential expiry with sufficient verified renewal lead; no unauthenticated grace |
| ledgerRetentionPolicy, disclosurePolicy, auditPolicy | Required for affected mode, approved source/host policy reference/revision; no default weakening; retention as §2 |
| presentationEnabled | Boolean false; installation host only, not an access grant |

The host selects resource descriptors at an exact accepted Infrastructure revision. Desktop H2 uses separate Reader/Writer/Worker identities, owner namespace, approved endpoint, mTLS and signed namespace JWTs; consumer connection schema identifies ca.crt, client.crt, client.key and token.jwt in a protected owner/role directory, not arbitrary paths. Follow the [Infrastructure public contract](https://github.com/nuxt-layers/infrastructure/blob/master/CONTRACT.md), its environment catalogue, scoped Temporal and UTC assurance schemas and deferred acceptance register. The legacy H1 profile is synthetic-only; containers use assigned networks, never Windows loopback by assumption. Debian/Coolify and Hetzner/Coolify use independently catalogued and accepted equivalent bindings, never inferred Desktop settings. No consumer joins the private Temporal database or management network. Preserve credential renewal, rotation, provider recovery and UTC assurance evidence; no declaration establishes operational readiness.

Publish independently usable compiled Node.js entry points: structural gateway and ports, client-only Temporal adapter without worker SDK loading, worker adapter, optional separate Nuxt entry and browser-safe observation types. Retain compatible existing exports; document supported Node, SDK/server and provider feature matrix and exact accepted compatibility baseline (ADR-0008). Initialise only selected roles/resources after binding validation and assurance; release on shutdown, no implicit provider provisioning. Optional presentation uses a typed server helper and explicit host mount. Keep artefact-specific composition within the governing 50-line ceiling; no private imports or host-written SDK mapping, error rules, ledger algorithm or duplicate GUI. Independent minimal consumers use the actual standalone root CONTRACT.md, not this conceptual record as an implemented API.

Use reviewed permissively licensed current community software under approved TG standards and selection principles: Temporal TypeScript SDK (MIT), optional Zod validation only if needed; host-composed telemetry/logging before adding OpenTelemetry JS, Pino, Ajv or prom-client; Temporal Server/PostgreSQL and optional Temporal Web UI are Infrastructure; Vitest/Testcontainers only for acceptance when justified. No mandatory paid services, restricted/open-core essential functionality or redundant engines. Review exact versions, transitive licences, SBOM, provenance, security and compatibility. Apply platform ASVS 5 L2 and relevant L3, reviewed NIST SP 800-53/SSDF, ISO/IEC 27001:2022, 27002:2022, 27017 (cloud), 27701 (privacy), ISO 22301:2019 and ISO/IEC 25010:2023 as applicable guidance, RFC 8446 and reviewed W3C Trace Context/OpenTelemetry, RFC 3339, and the [approved resources](RESOURCES.md). No certification or legal compliance assertion. Provider behaviour follows the [Temporal TypeScript SDK documentation](https://docs.temporal.io/develop/typescript), qualified by the selected exact releases.

Operational telemetry: expose per-binding qualified readiness, RPC count/latency, admission rejection, in-flight count, unknown claims where authorised, worker start/drain durations, poller observations, credential renewal failure and observation age; count unique execution/run/attempt separately. Optional redacted spans use W3C Trace Context; no high-cardinality tenant/payload labels in shared metrics. Observability owns aggregation and alert policy; Notifications owns delivery. The adapter owns no recurring business task, scheduler or recovery daemon. Credential reload, bounded retry/reconnect, local health refresh and drain are technical lifecycle activities, independent of Scheduler. Native elapsed timers are permitted; no persistent cache or cross-owner reporting store. Capacity and availability targets are installation-specific; §7 defines the reference workload and mandatory bounded failure behaviour. Infrastructure owns recovery RPO/RTO and capacity approval; source owners own business continuity.

## 6. Presentation, help and internationalisation

**TG-03 — Optional read-only operations workspace.** Supply an artefact-owned embeddable Nuxt component and optional server adapter in the same package, explicit ./nuxt contribution; standard applicable app/server/shared directories. Host enables, places and protects the workspace (representative route /admin/infrastructure/temporal), supplies authenticated access state and the authorised load function; disabled mode adds no route, component registration, API calls or SDK to the browser. Browser receives only the safe observation type; host independently authorises each server request. Default manual refresh with explicit last-observed time; optional automatic refresh no more frequently than every 30 seconds while visible and authorised, cancel on navigation and clear data on scope/session change. No mutations, direct provider links with credentials, raw histories or force-success. Domain-owned remedies link only to separately authorised destinations; Infrastructure's native Temporal UI remains a separate Domain 1 interface.

| View / help context | Content and interactions |
| --- | --- |
| Overview / temporal-gateway.overview | Binding readiness, adapter/provider revision where known, qualified observation age and scope; refresh, clear stale/partial indicators, accessible unavailable/denied and retry feedback |
| Workers / temporal-gateway.workers | Bound queue, workflow/activity poller observations (not guaranteed live workers), permitted build/worker/drain facts where available; no worker control; distinguish absent data from zero |
| Executions and schedules / temporal-gateway.executions | Bounded first-page sample of safe reference/status, kind and run if disclosed; local filter/sort by kind/status/reference, no misleading total or fabricated pagination; exact source-owner links only where independently authorised |
| Failures and reconciliation / temporal-gateway.reconciliation | Safe qualified uncertainty/failed readiness facts, correlation if disclosed, coverage, next corrective guidance and source-owned remedy link; no raw logs, unsupported historical trends or direct retry/cancel |
| Connections and compatibility / temporal-gateway.compatibility | Optional redacted binding and version facts, stale credential/compatibility indicator; no endpoints revealing restricted topology, tokens, paths or certificate material |

All views show loading, authorised empty sample, partial, stale, unavailable, denied, unknown and successful refresh distinctly. Preserve focus, announce status updates without stealing focus, clear sensitive previous scope on access failure, use responsive keyboard/touch controls and semantic tables with accessible labels; provide non-colour status indication and readable time/duration. Apply WCAG 2.2 AA, approved UI components and Theme Manager semantic tokens in light/dark; host owns navigation/theme selection and visual integration. No business/public pages. Essential corrective instructions remain available without Help.

Native help applies to the optional workspace and authorised operational users: contribute release-compatible source-owned help/ resources, en-GB initially, topics temporal-gateway.overview, workers, executions, reconciliation, compatibility, security, connection-setup, rotation, recovery and errors (all under temporal-gateway namespace). Cover role and authority, readiness versus business outcome, first-page limits, refresh, uncertainty and safe owner escalation, missing time/credentials, drain and recovery; restrict operational topics to authorised operators, no secrets or private topology. Source owns content and context mapping, Help resolves contributions through approved resource activation; no direct dependency on a running Help service. Headless consumer documentation in root CONTRACT.md covers exact exports, independent install, ledger guarantees and integration examples, settings, roles, scope, codes, operation certainty, lifecycle, handler idempotency, provider compatibility and recovery.

Native i18n/ resources own complete initial en-GB messages with stable temporal-gateway namespace: screen.<view>.title/description, field.<field>.label/hint, action.refresh, state.<state>, coverage.<coverage>, feedback.loading/empty/partial/stale/unavailable/denied/unknown, error suffixes in §3 and help topic titles. Cover every visible label, state, correction, accessible announcement and error; approved bounded parameters are integers, safe field labels, permitted opaque references and qualified time/duration values. Use BCP 47, CLDR/ECMA-402 and viewer locale/time zone for display, preserve UTC provider facts and source timing, support RTL/plurals; deterministic en-GB fallback and validated host overrides. No hard-coded user-facing exception text or translated executable data. Localisation of source content is not applicable; provider status is a stable code, not content for translation. Contribute resources through ADR-0011/ADR-0022 conventions; host resolves them and keeps restricted help out of public bundles.

## 7. Acceptance criteria

G1 assesses this complete design and its real dependency boundaries; G2–G4 require evidence at the corresponding later gate, not claims inferred from design. Use the actual accepted compatible provider and package revisions. The following requirements supplement the governing criteria.

| Gate | Requirement and observable acceptance condition |
| --- | --- |
| G2, G3 | TG-01: independent Node-only consumer installs published package, uses documented structural and client-only exports without Nuxt/Vue or private imports; client-only mode does not load worker SDK. Real secured Temporal starts, signals, cancels, creates paused, updates preserving pause, resumes and deletes schedules; exact run/status and supported whole-second timing survive restart. Unsupported timing, unregistered handler and raw SDK invocation are refused; no business result inferred. |
| G2, G3 | TG-02: durable ledger survives process and provider restart; concurrent identical requests return the same qualified receipt, conflicting fingerprints, stale revisions and competing writers refuse; lost acknowledgement, ledger write failure and crash before/after submission remain unknown and fence conflicting writes. Absence does not resolve a pending signal/cancel. Authorised evidence-based resolution preserves prior state; repeated activity after committed business effect produces no duplicate effect in a conforming owner. |
| G2, G3 | TG-04: wrong namespace, role, credential, certificate, clock assurance, tenant/owner/group or expired authority causes no unauthorised provider call or disclosure. Provider timeout after submission yields unknown; cancellation, close and drain cannot assert false completion. Separate Reader, Writer and Worker credentials, live token renewal, certificate rotation/restart, bounded startup/drain, replay-compatible worker recovery and real provider outage/restart demonstrated. Restore isolated provider/ledger cut-offs, reconcile before promotion and preserve uncertainty. No plaintext fallback. |
| G2, G3 | Validate complete settings and input bounds, lifecycle transitions, mapping/version stability, all operations and safe error categories, malformed provider responses, required audit gate and normalisation/logging outage. Logs/evidence contain no credentials, payloads or forbidden fields; source projections separate runs/attempts and unavailable counts. No secret, unfiltered inventory or authority by identifier. |
| G3 | Reference workload on accepted Desktop provider: 10 concurrent callers across at least two scoped sources, 100 valid distinct technical commands plus repeated/conflicting commands and 100 exact reads; with healthy qualified time/provider, at least 95% of ordinary RPCs return within 2 seconds excluding durable workflow completion, all calls settle or qualify uncertainty within configured 10-second RPC budget (including queue and retries). Observe no unbounded queue, resource leak or cross-scope result; throttle over configured capacity, preserve accepted work, bound drain/startup and recover after load subsides. Record hardware, provider/version, limits and coverage; do not infer production sizing. |
| G2, G3 | TG-03: independently compose optional Nuxt contribution in minimal host; disabled/headless mode adds no UI access. Real authorised Reader snapshot, 50-per-kind cap, partial/stale/denied/empty distinction, direct endpoint denial, scope change clears prior data, all views keyboard/reflow/light/dark and applicable WCAG 2.2 AA, locale/fallback/help resolution and absent optional Help. No mutation or raw payload access. |
| G4 | Compose Scheduler's selected Temporal mode through public ports and durable source ledger; due plan and source attempts remain Scheduler-owned. Representative Workflow/Process execution through the selected scheduling arrangement retains independent decisions. Message Queue operates without Gateway. Reconcile real provider loss and recovery with no silent fallback. Demonstrate selected dependency graph and startup/wait paths are acyclic, actual qualified Clock independent of Gateway, approved scope/credentials and complete required evidence, unchanged compatible consumer and applicable composition ceiling. |
| G4 | Host integrates protected workspace using real IAM, approved provider observations and UI/Theme Manager, with owner visual approval and authorised domain links. Verify infrastructure acceptance prerequisites for the selected environment; production requires separate approved operational profile, recovery and security evidence. |

No implementation tests, builds, releases or provider acceptance are implied. TG-05 maintains consistency with the authoritative conceptual record; evidence remains in the owning repositories and acceptance PRs.

## 8. Cross-artefact reconciliation and acceptance boundaries

All provider contracts remain independently owned. The six coordinated upstream reconciliation PRs have all been merged into their respective master branches. The references below identify both the merged changes and reviewed authoritative source revisions. This establishes the documentation boundary, not an operational acceptance claim.

| Owner | Authoritative basis and applied binding |
|---|---|
| Architecture | [merged PR #200](https://github.com/nuxt-layers/architecture/pull/200) / [approved design](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/adapters/temporal-gateway/adapters-record.md) reconciles TG design, artefact declaration, Scheduler and Infrastructure source records. |
| Authorisation | [merged PR #43](https://github.com/nuxt-layers/authorisation/pull/43) / [merged owner contract](https://github.com/nuxt-layers/authorisation/blob/606578c0c4dfc6529250abbdbf23afc2cb9ffc48/CONTRACT.md) registers explicit owner-qualified permission vocabulary using target v5 decision contract; current role assignment and applicable procedure remain mandatory. |
| Scheduler | [merged PR #3](https://github.com/nuxt-layers/scheduler/pull/3) / [merged owner contract](https://github.com/nuxt-layers/scheduler/blob/1a46d28124fcab1cb50ef0d7bc7d8e6589c8c449/CONTRACT.md) adds selected Temporal provider binding to its existing Booking facet; Scheduler owns due work, attempts, ledger resource and source eligibility. |
| Infrastructure | [merged PR #57](https://github.com/nuxt-layers/infrastructure/pull/57) / [merged owner contract](https://github.com/nuxt-layers/infrastructure/blob/1552a3eb1c44d9401b79ba47f3ea415e8399f87f/CONTRACT.md) clarifies H2 descriptor and installed version/evidence tuple. No new deployed version assertion. |
| Logging | [merged PR #3](https://github.com/nuxt-layers/logging/pull/3) / [merged owner contract](https://github.com/nuxt-layers/logging/blob/5f5a2a49df1dc65551565c0e171a2526b9ca0a42f3db51a08ac5e55018c13712/CONTRACT.md) specifies Gateway producer projection using existing submit/submitDurable/getReceipt. |
| Audit | [merged PR #6](https://github.com/nuxt-layers/audit/pull/6) / [merged owner contract](https://github.com/nuxt-layers/audit/blob/df65b00275772083b6750981456113a72235fb4b/CONTRACT.md) specifies Gateway source definitions and existing AuditAssertion / submit / reconcileReceipt projection. |
| Clock | [Contract 1.3 / compatibility 1](https://github.com/nuxt-layers/clock/blob/6c52d96ae960a2c593d60f758b8530ae4d45163b/CONTRACT.md): /core createRequiredClock(provider, settings?), Infrastructure UTC-qualified synchronous ClockPort.now adapted to HostV1.now; null on refusal; no system fallback. |
| Error Normalisation | [target 1.0.0, positional compatibility 0.1.0](https://github.com/nuxt-layers/error-normalisation/blob/088f6c790af89357171481287700b4783a7ac263/CONTRACT.md): normaliseError(raw,inputCode,catalogue,context?,disclosure?), schema 1, source temporal-gateway, definition revision 1; map exact suffix, category and message key; confirmed rejection maps rejected, unknown maps uncertain, accepted technical fact never proves a business commit. Use the positional overload; disclose only approved public fields. For compatibility with 0.1.0 omit cause and correlation from normalisation context unless both explicitly authorised; never rely on newer diagnostic switches to suppress legacy combined correlation. |
| Configuration | [Current contract](https://github.com/nuxt-layers/configuration/blob/11a3be47e939964ed9c827240ee9a5dc80ed79ae/CONTRACT.md): host registers approved source declarations and binds effective revision at activation; no live configuration dependency or browser scope. |
| UI / Theme Manager | [UI](https://github.com/nuxt-layers/ui/blob/026bf19005e86bcf1496d7839c16570713aee17c/CONTRACT.md), [Theme Manager](https://github.com/nuxt-layers/theme-manager/blob/0decbacb1c8566ab4e1f9d0b784a27bf4c47115e/CONTRACT.md): host composes approved public components and semantic tokens; optional workspace refusal does not disable headless core. |
| Workflow / Process | Approved [Workflow](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/capabilities/workflow/capability-record.md) and [Process](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/capabilities/process/capability-record.md): indirectly through Scheduler; no direct Gateway binding required. |
| Reporting / Observability / Notifications / Privacy / Help | [Reporting](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/capabilities/reporting/capability-record.md), [Observability](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/services/observability/services-record.md), [Notifications](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/services/notifications/services-record.md), [Privacy](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/capabilities/privacy/capability-record.md), [Help](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/presentation/help/presentation-record.md): conceptual authority because root contracts not retrieved; direct imports unnecessary. Host/source resolves selected optional exchanges as specified below. |
| Legal Compliance | [Target Booking facet](https://github.com/nuxt-layers/legal-compliance/blob/57d6fa1565363f49b105069da2d9b42dd5c96959/CONTRACT.md); source/host qualified legal constraints, not direct Gateway dependency. |
| Message Queue | Independent, no Gateway dependency or custody relationship. |

### Temporal Gateway permission registration (TG-01–05)

The existing Gateway dotted command vocabulary remains stable. Authorisation registration uses the exact resource:action names below, owner `temporal-gateway`, active definition revision 1. No automatic conversion, wildcard registration or alias grants. The issuing owner declares no public, guest, delegated or owner-delegable eligibility; catalogue facts are empty unless subsequently versioned. Resource type is the full name before the colon; build a current trusted descriptor with actual scope and opaque resource/worker/binding ID, not a browser-provided claim. Tenant scope requires the source-verified owning group; absence refuses rather than inventing one. Installation uses Domain 2 and no tenant/group. The source owns eligibility, including exact run/attempt. All mappings require exact individually assigned rights; a source service has verified standing, credential audience, approved purpose and scoped mTLS/JWT, not human AAL.

| Gateway identifier | Authorisation name | Risk | Effect | Scope | Additional restriction |
|---|---|---|---|---|---|
| temporal-gateway.binding.manage | temporal-gateway.binding:manage | medium | change | installation | human-approved binding; scoped service may connect/drain/close only an already-approved immutable revision; no service setting change |
| temporal-gateway.worker.manage | temporal-gateway.worker:manage | medium | change | installation | service starts/drains/stops only registered deployment; human change requires separate current approval |
| temporal-gateway.status.read | temporal-gateway.status:read | low | view | both | exact deployment/status |
| temporal-gateway.inventory.read | temporal-gateway.inventory:read | medium | view | installation | installation Reader only; explicit grant |
| temporal-gateway.resource.read | temporal-gateway.resource:read | low | view | both | exact resource |
| temporal-gateway.execution.start | temporal-gateway.execution:start | medium | change | both | exact owner resource and source eligibility |
| temporal-gateway.execution.signal | temporal-gateway.execution:signal | medium | change | both | exact run and source eligibility |
| temporal-gateway.execution.cancel | temporal-gateway.execution:cancel | medium | change | both | exact run and source eligibility |
| temporal-gateway.schedule.create | temporal-gateway.schedule:create | medium | change | both | exact schedule |
| temporal-gateway.schedule.update | temporal-gateway.schedule:update | medium | change | both | exact schedule |
| temporal-gateway.schedule.control | temporal-gateway.schedule:control | medium | change | both | exact schedule |
| temporal-gateway.execution.reconcile | temporal-gateway.execution:reconcile | medium | view | both | exact operation, no change |
| temporal-gateway.execution.recover | temporal-gateway.execution:recover | critical | change | both | human only; AAL2 phishing resistant, max age 300 seconds, source procedure and evidence |
| temporal-gateway.worker.execute | temporal-gateway.worker:execute | medium | change | both | non-human only, exact registered handler/attempt |

“Both” means installation or actual tenant, not an inherited grant. Register the explicit service-eligible subset (all low/medium entries except human-only changes as restricted above); apply higher effective risk and assurance where applicable. Human sensitive binding/worker changes and recovery require phishing-resistant AAL2 within 300 seconds or stricter current policy, explicit human authority and required procedure/evidence; machine lifecycle cannot make or approve those changes. For medium-risk shared catalogue operations, Gateway/source must enforce this additional human branch before calling the provider; the Authorisation decision alone is insufficient. Domain 1 native Infrastructure administration remains outside application IAM and cannot imply Gateway rights. A deny, step-up, unavailable decision, missing descriptor/group or missing required procedure refuses; no provider access. Recheck on each stage and disclosure. Existing accepted unrelated registrations/roles are unchanged. New permissions must not appear through existing wildcard snapshots.


### Technical source integrations and target compatibility (TG-01–05)

- **Authority:** the explicit Gateway permission registration table is normative for this artefact; use Authorisation's owner-qualified catalogue grammar and trusted decision port. No new permissions are assigned automatically.
- **Scheduling:** Scheduler owns the selected Temporal port binding, occurrence/attempt/retry policy and durable ledger resource. Workflow and Process interact indirectly through Scheduler; no direct Gateway consumption or business approval/advancement. Message Queue is independent.
- **Diagnostics:** the host binds Logging's producer declaration and submit/submitDurable/getReceipt contract; map warning to warn and critical to fatal, retain info/error. Generate stable eventId per fact, category operational, source temporal-gateway, definition version 1, approved purpose/classification/retention/disclosure/preservation reference and occurrence-time evidence. No qualified occurrence time: only a bounded local degraded diagnostic, or source-authorised host observed time explicitly marked unknown; no fabricated source time. No diagnostic is a custody receipt or authority.
- **Evidence:** registered source temporal-gateway, exact event type and definition version 1, families 2 (access denied), 4 (binding changed), 7 (inventory access), 12/13 (worker/schedule/execution/reconciliation/recovery). Host/source selects risk/capture tier under Audit policy, mandatorily controlled/critical for required prior evidence; separate intent and outcome IDs; stable retries. Audit.submit and reconcileReceipt own custody. Technical accepted maps to authorised/committed only for the technical operation fact, never source business success; rejected maps to denied/failed as established, unknown to unconfirmed. Gate only on confirmed accepted receipt with evidenceId and applicable current policy. No duplicate Audit store.
- **Reporting, Observability, Notifications, Privacy, Legal Compliance and Help:** conceptual provider facets are the authoritative source where root contracts are unpublished or limited. Gateway offers an authorised bounded technical projection to Reporting; host forwards metric facts to Observability and optional qualified failure alert facts to Notifications (no delivery or receipt semantics in Gateway). Privacy and Legal Compliance are upstream source/host policy constraints, not direct Gateway calls. Help discovers source-owned restricted native resources, never a runtime dependency. No new mandatory imported interfaces or cycle. Provider-specific adapter implementations must use their owner contracts when published; absence of optional services changes only their contributions. Required disclosure, retention, policy or audit assurance missing refuses affected processing, regardless of these optional exchanges.
- **Compatibility:** Desktop H2 requires Infrastructure protected role descriptor, secured namespace, qualified UTC, current configuration revision, selected exact server/image and SDK version and supported feature/replay evidence; current candidate SDK 1.24.0, Node >=26. H1 synthetic only; no inferred compatibility for other environments, no claim that a known development candidate has passed G3. A host supplies protected descriptor and approved feature evidence; Gateway verifies exact binding, allowed operations and current trust, refuses absent/unsupported/changed combinations before effect. Worker bundle/handler catalogue is bound at trusted composition, immutable by build and role. Provider-specific factory belongs to Gateway, never Scheduler/host-written SDK mapping.
- **Target contract:** preserve existing seven entry points and v1 legacy identifier encoding; additive compiled server-only /v1 target uses new installation-aware mapping version 2 and fingerprint version 2. No silent change of existing identity, ABI or installed package. New identifiers are nl-v2-kind- plus lower-case SHA-256 of UTF-8 JSON array [installationId, owner, scopeKind, tenantId-or-null, kind, resourceId]. Fingerprint binds version, reference, positive source revision, command kind and explicit normalised command field values in fixed contract order; no secrets, payload content or mutable correlation. Preserve exact stored mapping/claim and require approved fenced cutover for migration. Existing valid legacy scope is resolved in its isolated installation namespace; no inferred installation tenant. Public contract defines concrete signatures, worker resolver and protected descriptor, static resource contributions and independently usable synthetic ports; actual exports/resources and compatibility evidence remain G2–G4 implementation deliverables.


### Contract and verification boundary

The selected provider tuple, qualified time and actual role evidence must be established for every operational deployment, not guessed from a version catalogue. Documentation and substitutes can be developed now. The source-owner port signatures remain controlling; optional or unpublished provider facets require their own public implementation publication before that optional integration is enabled, not further Gateway conceptual design. There is no direct runtime requirement except qualified Clock, current Authorisation, Error Normalisation, secured Temporal and Writer ledger in selected mode. Mandatory audit/policy assurance is not optional when required. New provider-specific adapters belong to Gateway/owning composition, not Scheduler source code. Independent contract-conformant mocks use the same permissions, bounded references, qualified timing, exact claim/evidence semantics and recorded readiness/certainty, never bypass them.

ADR-0015 §4 and the Capability Standard exclude infrastructure integration adapters from capability.json: the governing artefact.json and package exports/CONTRACT.md declare the capability. The two machine-readable declarations use governing schemas; the toolchain record expresses the target optional Nuxt baseline, not a claim that current package/lockfile includes or verifies every declared tool.

## Appendix A — preserved development contract (0.1.0)

The following historical public contract and signatures describe the existing surface, not the proposed v1 interface. Historical evidence statements are retained as repository assertions, not re-verified here. Where the existing design falls short (particularly explicit installation identity, current authority checks, durable fencing/recovery, bounded lifecycle, resource contributions and normalisation), the target interface is required for future independent acceptance. Existing consumers must be migrated deliberately; do not silently tighten existing behaviour.

### Temporal Gateway — initial implementation contract

Framework-independent Node.js integration library (ADR-0015). Import the structural Gateway and host/provider ports from @nuxt-layers/temporal-gateway; the Desktop adapter is a separate /temporal export. Server clients that do not deploy workers use /temporal/client (the same desktopProvider and observation types, without loading the worker SDK). The original /temporal entry point retains all existing exports, including DesktopWorker. The headless exports require no Nuxt or Vue; no business persistence, queue custody or approval authority.

Host supplies trusted scope, revision, correlation, authorization on every operation, registered handler/queue and signal names, qualified Clock observation and durable OperationLedger. Ledger claim must atomically bind scope and operation ID to canonical fingerprint, reject stale revisions and competing resource mutations, survive restart, and retain uncertain claims until owner-controlled reconciliation. The in-memory ledger in unit fixtures is not a production implementation. Do not reclaim pending claims based on age. A receipt is a technical acknowledgement only. Reconcile returns a provider observation, not proof of a particular signal, cancellation or business outcome. Absence is not proof of non-submission.

Desktop adapter uses infrastructure owner/role and consumer-directory files ca.crt, client.crt, client.key, token.jwt. Fixed loopback endpoint and TLS server name; no plaintext fallback. Re-reads credentials for every client operation. Workers refresh tokens; certificate rotation requires controlled restart. Adapter validates connection.json against the exact provisioned owner, role, namespace, endpoint and credential file names. The host still controls access to the protected directory. Host deploys trusted workflow bundles; no arbitrary path from an HTTP client. Schedule adaptation supports whole-second intervals, optional epoch offset and strict whole-second UTC start/end bounds (canonical ISO string with .000Z), explicit SKIP or BUFFER_ONE overlap and caller-supplied catchup. Creates paused; updates preserve pause state. Unrecognised timing fields fail validation. Calendar/cron and destructive overlap forms intentionally unsupported; Scheduler interprets domain timing and retains business retry/catch-up authority. Reader-only inspectQueue and inventory are trusted host administration ports: report observed poller counts (not guaranteed live workers), first-page-only execution/schedule references and safe status, no raw provider metadata or payloads. Host must authorise the installation-wide namespace view; never use it for tenant-scoped access. Unavailable inventory is null, not empty. Worker credentialGeneration is a non-secret local counter of successfully applied token changes; it does not establish provider authentication by itself. Worker registration accepts optional trusted named activities; the root ActivityHandler and ActivityAttempt types expose attempt number, previous heartbeat checkpoint, cancellation signal and heartbeat submission without SDK imports. Heartbeats are not proof of durable provider custody until independently observed. Handlers must cooperate with cancellation, keep arguments, checkpoint values and errors free of confidential data unless protected by an appropriate host codec, and enforce their own idempotent business effects. Provider-specific readiness proof and bounded startup remain outstanding. Host diagnostic callback receives safe code and correlation only; Error Normalisation integration is host-composed.

#### Acceptance status
The merged foundation passed local implementation and independent secured acceptance including workflow/activity recovery, uncertainty, role denial and real provider restart. This operational extension is a candidate; canonical build, extended independent acceptance and host GUI verification remain required.

#### Required Clock composition
The host must supply `DesktopConnection.clock` through the accepted Clock artefact and a qualified infrastructure UTC provider. `QualifiedClock.now()` accepts a synchronous or asynchronous UTC instant, or null when unavailable. Credential validation and absolute SDK RPC deadlines use this reading; no implicit system-clock fallback. Missing, rejected or malformed readings prevent provider access and cause degraded readiness or uncertain operation results. Worker credential reload fails closed on loss of qualified time. HostPorts extends the same structural Clock contract for technical observation timestamps; absent qualification is represented as null. Hosts supply source assurance; the adapter does not configure NTP/NTS or infer trust from a syntactically valid timestamp. Native elapsed-duration timers and Temporal SDK internals remain technical mechanisms. Schedule boundaries are already-interpreted instants from the caller, not independently calculated domain timing. The library intentionally does not import the Clock implementation.

#### Optional Nuxt presentation (ADR-0009, ADR-0015; TG-03)

The same package contains a separate optional Nuxt contribution. Add `'@nuxt-layers/temporal-gateway/nuxt'` to the host's extends only when wanted; the host also composes the approved UI and Theme Manager. No routes, components, endpoints, styles or plugins are automatically registered by Gateway; omitting the contribution or leaving `runtimeConfig.public.temporalGatewayPresentation: false` and not mounting the explicit component is the disabled mode. The host chooses and protects the route. Enable `runtimeConfig.public.temporalGatewayPresentation: true` and mount the public component in the host's route:

```vue
<script setup lang="ts">
import TemporalOperations from '@nuxt-layers/temporal-gateway/presentation'
import type { TemporalOperations as Observation } from '@nuxt-layers/temporal-gateway/operations'
// access is a reactive host-provided checking/denied/permitted value.
const load = () => $fetch<Observation>('/api/temporal-operations', { cache: 'no-store', retry: 0 })
</script>
<template>
  <TemporalOperations v-if="useRuntimeConfig().public.temporalGatewayPresentation" :access="access" :load="load"/>
</template>
```

The example intentionally leaves `access` to the host's authenticated session contract; it is never authorisation evidence. The host must authorise each server request independently before invoking `observeTemporalOperations` from `@nuxt-layers/temporal-gateway/nuxt/server`, passing trusted namespace, queue, actual adapter revision, qualified Clock and a scoped Reader factory using the public /temporal/client export (or null if not configured). Never accept scope or credentials from browser input. No mutations. The helper returns the browser-safe type `TemporalOperations` from the type-only `/operations` export; missing/failed observations remain unavailable. It closes the Reader and discards observations if final qualified time is unavailable. The host sets private no-store, no framing, no referrer, document language/direction and authenticates access to its page/API. The component owns localisable English messages (optional locale and message overrides) and uses shared UI, not its own palette. It distinguishes provider observations from business results and does not assert worker liveness or complete history. Host supplies real IAM for operational deployment; synthetic test sessions are acceptance only.

Verify headless imports without Nuxt/Vue, separate optional Nuxt composition and disabled mode, authorised real Reader observations, bounded records, keyboard/reflow, light/dark and manual presentation. Preserve the 50-line artefact-specific host composition ceiling. No capability manifest or new provider authority is introduced.


### Existing compiled TypeScript declarations

Root:
```ts
export type Scope = Readonly<{
    owner: string;
    tenant: string;
    resource: string;
}>;
export type Context = Readonly<{
    scope: Scope;
    revision: number;
    correlation: string;
    operationId: string;
}>;
export type Operation = {
    kind: 'start';
    handler: string;
    queue: string;
    payloadRef: string;
    timeoutMs: number;
} | {
    kind: 'signal';
    signal: string;
    runId: string;
    payloadRef: string;
} | {
    kind: 'cancel';
    runId: string;
} | {
    kind: 'schedule-create' | 'schedule-update';
    handler: string;
    queue: string;
    payloadRef: string;
    intervalMs: number;
    timeoutMs: number;
    catchupMs: number;
    offsetMs?: number;
    startAt?: string;
    endAt?: string;
    overlap?: 'SKIP' | 'BUFFER_ONE';
} | {
    kind: 'schedule-pause' | 'schedule-resume' | 'schedule-delete';
};
export type Code = 'accepted' | 'invalid' | 'forbidden' | 'conflict' | 'unavailable' | 'uncertain' | 'unsupported';
export type Receipt = Readonly<{
    operationId: string;
    correlation: string;
    revision: number;
    reference: string;
    disposition: 'accepted' | 'rejected' | 'unknown';
    code: Code;
    runId?: string;
}>;
export type Observation = Readonly<{
    state: 'observed' | 'absent' | 'unknown' | 'denied';
    reference: string;
    observedAt: string | null;
    source: 'provider' | 'gateway';
    status?: string;
    runId?: string;
}>;
export type Readiness = Readonly<{
    state: 'ready' | 'degraded' | 'closed';
    observedAt: string | null;
}>;
export interface ProviderPort {
    execute(reference: string, operation: Operation): Promise<{
        runId?: string;
    }>;
    observe(reference: string, kind: 'execution' | 'schedule', runId?: string): Promise<{
        status: string;
        runId?: string;
    } | null>;
    readiness(): Promise<void>;
    close(): Promise<void>;
}
export interface OperationLedger {
    claim(context: Context, fingerprint: string): Promise<{
        state: 'claimed';
    } | {
        state: 'pending';
    } | {
        state: 'conflict';
    } | {
        state: 'recorded';
        receipt: Receipt;
    }>;
    record(context: Context, fingerprint: string, receipt: Receipt): Promise<void>;
}
/** Trusted host-composed Clock. Null or rejection means no qualified instant. */
export interface QualifiedClock {
    now(): string | null | Promise<string | null>;
}
export interface HostPorts extends QualifiedClock {
    authorise(context: Context, action: Operation['kind'] | 'observe'): Promise<boolean>;
    ledger: OperationLedger;
    diagnostic?(fact: Readonly<{
        code: Code;
        correlation: string;
        disposition: Receipt['disposition'];
    }>): void;
}
export declare function resourceReference(scope: Scope, kind: 'execution' | 'schedule'): string;
export declare class Gateway {
    constructor(provider: ProviderPort, host: HostPorts, registry: Readonly<Record<string, readonly string[]>>, signals: readonly string[]);
    execute(c: Context, input: Operation): Promise<Receipt>;
    reconcile(c: Context, kind: 'execution' | 'schedule', runId?: string): Promise<Observation>;
    readiness(): Promise<Readiness>;
    close(): Promise<void>;
}
/** Technical attempt context; the registered owner retains business authority. */
export interface ActivityAttempt {
    readonly attempt: number;
    readonly heartbeatDetails: unknown;
    readonly cancellationSignal: AbortSignal;
    heartbeat(checkpoint: unknown): void;
}
export type ActivityHandler = (attempt: ActivityAttempt, ...args: unknown[]) => Promise<unknown>;

```

/temporal/client and /temporal:
```ts
import type { QualifiedClock } from './index.js';
export interface DesktopConnection {
    directory: string;
    owner: string;
    role: 'Reader' | 'Writer' | 'Worker';
    timeoutMs: number;
    clock: QualifiedClock;
}

import type { ProviderPort } from './index.js';
import { type DesktopConnection } from './temporal-credentials.js';
export type { DesktopConnection } from './temporal-credentials.js';
export interface QueueObservation {
    state: 'observed' | 'unknown';
    workflowPollers?: number;
    activityPollers?: number;
}
export interface InventoryObservation {
    state: 'observed' | 'unknown';
    executions: readonly {
        reference: string;
        status: string;
    }[] | null;
    schedules: readonly {
        reference: string;
        status: string;
    }[] | null;
    coverage: 'first-page-only' | 'unavailable';
}
export interface DesktopProvider extends ProviderPort {
    inspectQueue(queue: string): Promise<QueueObservation>;
    inventory(): Promise<InventoryObservation>;
}
export declare function desktopProvider(config: DesktopConnection): DesktopProvider;

import type { ActivityHandler } from './index.js';
import { type DesktopConnection } from './temporal-credentials.js';
export { desktopProvider } from './temporal-client.js';
export type { DesktopConnection, QueueObservation, InventoryObservation, DesktopProvider } from './temporal-client.js';
export interface WorkerRegistration {
    queue: string;
    build: string;
    workflowsPath: string;
    concurrency: number;
    drainMs: number;
    activities?: Readonly<Record<string, ActivityHandler>>;
}
export type WorkerState = 'registered' | 'starting' | 'polling' | 'draining' | 'stopped' | 'failed';
export declare class DesktopWorker {
    constructor(config: DesktopConnection, registration: WorkerRegistration);
    get state(): WorkerState;
    get credentialGeneration(): number;
    start(): Promise<void>;
    drain(): Promise<WorkerState>;
}

```

/operations (type-only):
```ts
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

```

/presentation:
```ts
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

```

/nuxt/server:
```ts
type Reader = Pick<DesktopProvider, 'readiness' | 'inspectQueue' | 'inventory' | 'close'>
export type TemporalObservationContext = {
  namespace: string; queue: string; adapterRevision: string;
  clock: QualifiedClock; reader: (() => Reader) | null
}
export function observeTemporalOperations(context: TemporalObservationContext): Promise<TemporalOperations>
```

Existing implementation uses caller-composed credentials and legacy tenant-only scope, legacy identifier mapping, restricted schedule catch-up (10,000–86,400,000 ms), and a narrower ledger interface; cannot claim the new bounds or installation scope. Current source exposes no v1 export. Target package publication, worker registration, help and i18n resources and actual installed compatibility evidence remain implementation and acceptance work; the permission mapping and provider selection rules are specified above.
