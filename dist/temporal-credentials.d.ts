import type { QualifiedClock } from './index.js';
export interface DesktopConnection {
    directory: string;
    owner: string;
    role: 'Reader' | 'Writer' | 'Worker';
    timeoutMs: number;
    clock: QualifiedClock;
}
export declare function credentials(config: DesktopConnection): Promise<{
    deadlineMs: number;
    apiKey: string;
    address: string;
    tls: {
        serverRootCACertificate: NonSharedBuffer;
        serverNameOverride: string;
        clientCertPair: {
            crt: NonSharedBuffer;
            key: NonSharedBuffer;
        };
    };
}>;
