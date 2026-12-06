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
    #private;
    private readonly config;
    private readonly registration;
    constructor(config: DesktopConnection, registration: WorkerRegistration);
    get state(): WorkerState;
    get credentialGeneration(): number;
    start(): Promise<void>;
    drain(): Promise<WorkerState>;
}
