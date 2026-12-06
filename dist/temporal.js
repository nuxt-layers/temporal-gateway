import { NativeConnection, Worker } from '@temporalio/worker';
import { Context as ActivityContext } from '@temporalio/activity';
import { credentials } from './temporal-credentials.js';
export { desktopProvider } from './temporal-client.js';
export class DesktopWorker {
    config;
    registration;
    #state = 'registered';
    #connection;
    #worker;
    #completion;
    #refresh;
    #refreshing = false;
    #credentialGeneration = 0;
    #currentToken;
    constructor(config, registration) {
        this.config = config;
        this.registration = registration;
        this.config = Object.freeze({ ...config });
        const activities = registration.activities ?? {};
        if (typeof activities !== 'object' || Array.isArray(activities) || Object.keys(activities).length > 100
            || Object.entries(activities).some(([name, handler]) => !/^[A-Za-z][A-Za-z0-9_]{0,127}$/.test(name) || ['constructor', 'prototype', 'toString', 'valueOf'].includes(name) || typeof handler !== 'function'))
            throw new Error('Invalid activity registration');
        this.registration = Object.freeze({ ...registration, activities: Object.freeze({ ...activities }) });
        if (config.role !== 'Worker' || !/^[\w.:-]{1,128}$/.test(registration.queue) || !/^[\w.:-]{1,128}$/.test(registration.build)
            || !registration.workflowsPath || !Number.isSafeInteger(registration.concurrency) || registration.concurrency < 1 || registration.concurrency > 100
            || !Number.isSafeInteger(registration.drainMs) || registration.drainMs < 1000 || registration.drainMs > 60000)
            throw new Error('Invalid worker registration');
    }
    get state() { return this.#state; }
    get credentialGeneration() { return this.#credentialGeneration; }
    async start() {
        if (this.#state !== 'registered')
            throw new Error('Worker already started');
        this.#state = 'starting';
        try {
            const { deadlineMs: _deadlineMs, ...transport } = await credentials(this.config);
            this.#connection = await NativeConnection.connect(transport);
            this.#currentToken = transport.apiKey;
            this.#credentialGeneration = 1;
            this.#worker = await Worker.create({ connection: this.#connection, namespace: 'nl-' + this.config.owner, taskQueue: this.registration.queue,
                workflowsPath: this.registration.workflowsPath, buildId: this.registration.build,
                activities: Object.fromEntries(Object.entries(this.registration.activities ?? {}).map(([name, handler]) => [name, async (...args) => {
                        const context = ActivityContext.current();
                        const attempt = Object.freeze({ attempt: context.info.attempt, heartbeatDetails: context.info.heartbeatDetails,
                            cancellationSignal: context.cancellationSignal, heartbeat: (checkpoint) => context.heartbeat(checkpoint) });
                        return handler(attempt, ...args);
                    }])),
                maxConcurrentWorkflowTaskExecutions: this.registration.concurrency,
                maxConcurrentActivityTaskExecutions: this.registration.concurrency, shutdownGraceTime: this.registration.drainMs });
            this.#completion = this.#worker.run().then(() => { if (this.#state !== 'failed')
                this.#state = 'stopped'; }, () => { this.#state = 'failed'; }).finally(async () => {
                if (this.#refresh)
                    clearInterval(this.#refresh);
                this.#currentToken = undefined;
                try {
                    await this.#connection?.close();
                }
                catch {
                    this.#state = 'failed';
                }
            });
            this.#state = 'polling';
            this.#refresh = setInterval(() => {
                if (this.#refreshing || this.#state !== 'polling')
                    return;
                this.#refreshing = true;
                void credentials(this.config).then(c => { if (this.#state === 'polling' && c.apiKey !== this.#currentToken) {
                    this.#connection?.setApiKey(c.apiKey);
                    this.#currentToken = c.apiKey;
                    this.#credentialGeneration++;
                } }).catch(() => {
                    if (this.#state === 'polling') {
                        this.#state = 'failed';
                        try {
                            this.#worker?.shutdown();
                        }
                        catch { /* failed remains explicit */ }
                    }
                }).finally(() => { this.#refreshing = false; });
            }, 30000);
            this.#refresh.unref();
        }
        catch {
            this.#state = 'failed';
            try {
                await this.#connection?.close();
            }
            catch { /* safe failure */ }
            throw new Error('Worker startup failed');
        }
    }
    async drain() {
        if (this.#state === 'polling') {
            this.#state = 'draining';
            try {
                this.#worker?.shutdown();
            }
            catch {
                this.#state = 'failed';
            }
        }
        if (!this.#completion)
            return this.#state;
        let timer;
        try {
            await Promise.race([this.#completion, new Promise(r => { timer = setTimeout(() => { this.#state = 'failed'; r(); }, this.registration.drainMs + 5000); })]);
        }
        finally {
            if (timer)
                clearTimeout(timer);
        }
        return this.#state;
    }
}
