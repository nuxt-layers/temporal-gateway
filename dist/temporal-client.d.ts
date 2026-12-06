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
