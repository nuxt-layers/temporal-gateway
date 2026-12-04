import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client, Connection, WorkflowNotFoundError, ScheduleNotFoundError } from '@temporalio/client';
import { NativeConnection, Worker } from '@temporalio/worker';
import { Context as ActivityContext } from '@temporalio/activity';
async function qualifiedEpoch(clock) {
    try {
        const value = await clock.now();
        if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(value))
            throw new Error();
        const epoch = Date.parse(value);
        if (!Number.isFinite(epoch) || new Date(epoch).toISOString().slice(0, 19) !== value.slice(0, 19))
            throw new Error();
        return epoch;
    }
    catch {
        throw new Error('Qualified Clock unavailable');
    }
}
async function credentials(config) {
    if (!config || typeof config.directory !== 'string' || !config.directory || !/^[a-z][a-z0-9-]{1,29}[a-z0-9]$/.test(config.owner)
        || !['Reader', 'Writer', 'Worker'].includes(config.role) || !Number.isSafeInteger(config.timeoutMs) || config.timeoutMs < 1000 || config.timeoutMs > 30000)
        throw new Error('Invalid Temporal configuration');
    const read = (name) => readFile(resolve(config.directory, name));
    const [ca, crt, key, token, manifestBytes] = await Promise.all([read('ca.crt'), read('client.crt'), read('client.key'), read('token.jwt'), read('connection.json')]);
    const manifest = JSON.parse(manifestBytes.toString('utf8').replace(/^\uFEFF/, ''));
    const expected = { owner: config.owner, role: config.role, namespace: 'nl-' + config.owner, address: '127.0.0.1:7233', serverName: 'temporal', caFile: 'ca.crt', certificateFile: 'client.crt', keyFile: 'client.key', tokenFile: 'token.jwt' };
    if (!manifest || typeof manifest !== 'object' || Object.keys(manifest).length !== Object.keys(expected).length
        || Object.entries(expected).some(([k, v]) => manifest[k] !== v))
        throw new Error('Temporal consumer manifest mismatch');
    const apiKey = token.toString('utf8').trim();
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(apiKey))
        throw new Error('Invalid Temporal token');
    const payload = JSON.parse(Buffer.from(apiKey.split('.')[1], 'base64url').toString('utf8'));
    const deadlineMs = await qualifiedEpoch(config.clock) + config.timeoutMs;
    if (!Number.isFinite(payload.exp) || payload.exp * 1000 <= deadlineMs)
        throw new Error('Expired Temporal token');
    return { deadlineMs, apiKey, address: '127.0.0.1:7233', tls: { serverRootCACertificate: ca, serverNameOverride: 'temporal', clientCertPair: { crt, key } } };
}
export function desktopProvider(config) {
    config = Object.freeze({ ...config });
    let closed = false;
    const namespace = 'nl-' + config.owner;
    // New authenticated connection per bounded operation ensures refreshed JWT
    // and rotated credential files are read; no plaintext fallback.
    async function use(fn) {
        if (closed)
            throw new Error('Closed');
        const { deadlineMs, apiKey, ...transport } = await credentials(config);
        const conn = Connection.lazy({ ...transport, metadata: { authorization: 'Bearer ' + apiKey }, connectTimeout: config.timeoutMs });
        try {
            return await conn.withDeadline(deadlineMs, () => fn(new Client({ connection: conn, namespace })));
        }
        finally {
            await conn.close();
        }
    }
    return {
        async execute(reference, o) {
            if (config.role === 'Reader')
                throw new Error('Read-only connection');
            return use(async (client) => {
                switch (o.kind) {
                    case 'start': {
                        const h = await client.workflow.start(o.handler, { workflowId: reference, taskQueue: o.queue, args: [o.payloadRef], workflowExecutionTimeout: o.timeoutMs, workflowIdReusePolicy: 'REJECT_DUPLICATE' });
                        return { runId: h.firstExecutionRunId };
                    }
                    case 'signal':
                        await client.workflow.getHandle(reference, o.runId).signal(o.signal, o.payloadRef);
                        break;
                    case 'cancel':
                        await client.workflow.getHandle(reference, o.runId).cancel();
                        break;
                    case 'schedule-create':
                    case 'schedule-update': {
                        const action = { type: 'startWorkflow', workflowType: o.handler, taskQueue: o.queue, args: [o.payloadRef], workflowExecutionTimeout: o.timeoutMs };
                        const spec = { intervals: [{ every: o.intervalMs, offset: o.offsetMs }], startAt: o.startAt === undefined ? undefined : new Date(o.startAt), endAt: o.endAt === undefined ? undefined : new Date(o.endAt) };
                        const policies = { overlap: o.overlap ?? 'SKIP', catchupWindow: o.catchupMs };
                        if (o.kind === 'schedule-create')
                            await client.schedule.create({ scheduleId: reference, action, spec, policies, state: { paused: true } });
                        else
                            await client.schedule.getHandle(reference).update(previous => ({ action, spec, policies, state: { paused: previous.state.paused } }));
                        break;
                    }
                    case 'schedule-pause':
                        await client.schedule.getHandle(reference).pause();
                        break;
                    case 'schedule-resume':
                        await client.schedule.getHandle(reference).unpause();
                        break;
                    case 'schedule-delete':
                        await client.schedule.getHandle(reference).delete();
                        break;
                }
                return {};
            });
        },
        async observe(reference, kind, runId) {
            return use(async (client) => {
                try {
                    if (kind === 'schedule') {
                        const d = await client.schedule.getHandle(reference).describe();
                        return { status: d.state.paused ? 'paused' : 'active' };
                    }
                    const d = await client.workflow.getHandle(reference, runId).describe();
                    return { status: d.status.name, runId: d.runId };
                }
                catch (e) {
                    if (e instanceof WorkflowNotFoundError || e instanceof ScheduleNotFoundError)
                        return null;
                    throw e;
                }
            });
        },
        async inspectQueue(queue) {
            if (config.role !== 'Reader' || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(queue))
                return { state: 'unknown' };
            try {
                return await use(async (client) => {
                    const [workflow, activity] = await Promise.all([1, 2].map(taskQueueType => client.workflowService.describeTaskQueue({ namespace, taskQueue: { name: queue }, taskQueueType })));
                    return { state: 'observed', workflowPollers: workflow.pollers.length, activityPollers: activity.pollers.length };
                });
            }
            catch {
                return { state: 'unknown' };
            }
        },
        async inventory() {
            const unknown = { state: 'unknown', executions: null, schedules: null, coverage: 'unavailable' };
            if (config.role !== 'Reader')
                return unknown;
            try {
                return await use(async (client) => {
                    const [runs, schedules] = await Promise.all([
                        client.workflowService.listWorkflowExecutions({ namespace, pageSize: 50 }),
                        client.workflowService.listSchedules({ namespace, maximumPageSize: 50 })
                    ]);
                    const statuses = ['UNKNOWN', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED', 'TERMINATED', 'CONTINUED_AS_NEW', 'TIMED_OUT'];
                    return { state: 'observed', coverage: 'first-page-only',
                        executions: runs.executions.slice(0, 50).flatMap(e => typeof e.execution?.workflowId === 'string' && /^nl-v1-execution-[a-f0-9]{64}$/.test(e.execution.workflowId) ? [{ reference: e.execution.workflowId, status: statuses[e.status ?? 0] ?? 'UNKNOWN' }] : []),
                        schedules: schedules.schedules.slice(0, 50).flatMap(s => typeof s.scheduleId === 'string' && /^nl-v1-schedule-[a-f0-9]{64}$/.test(s.scheduleId) ? [{ reference: s.scheduleId, status: s.info?.paused === true ? 'paused' : s.info?.paused === false ? 'active' : 'unknown' }] : []) };
                });
            }
            catch {
                return unknown;
            }
        },
        async readiness() { await use(client => client.workflowService.describeNamespace({ namespace })); },
        async close() { closed = true; }
    };
}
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
