import type { ActivityHandler, ProviderPort, QualifiedClock } from './index.js';
export interface DesktopConnection {
    directory: string;
    owner: string;
    role: 'Reader' | 'Writer' | 'Worker';
    timeoutMs: number;
    clock: QualifiedClock;
}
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
    #private;
    private readonly config;
    private readonly registration;
    constructor(config: DesktopConnection, registration: WorkerRegistration);
    get state(): WorkerState;
    get credentialGeneration(): number;
    start(): Promise<void>;
    drain(): Promise<WorkerState>;
}
