import type { ActivityHandler, ProviderPort } from './index.js';
export interface DesktopConnection {
    directory: string;
    owner: string;
    role: 'Reader' | 'Writer' | 'Worker';
    timeoutMs: number;
}
export declare function desktopProvider(config: DesktopConnection): ProviderPort;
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
    start(): Promise<void>;
    drain(): Promise<WorkerState>;
}
