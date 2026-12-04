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
    #private;
    private readonly provider;
    private readonly host;
    private readonly registry;
    private readonly signals;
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
