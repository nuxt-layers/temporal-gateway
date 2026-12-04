import { createHash } from 'node:crypto';
const id = (value) => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value);
const run = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const integer = (v, min, max) => typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
const digest = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function validContext(c) {
    return !!c && !!c.scope && id(c.scope.owner) && id(c.scope.tenant) && id(c.scope.resource)
        && integer(c.revision, 1, Number.MAX_SAFE_INTEGER) && id(c.correlation) && id(c.operationId);
}
const instant = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.000Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
function normalise(o) {
    if (!o || typeof o !== 'object')
        return null;
    switch (o.kind) {
        case 'start':
            return id(o.handler) && id(o.queue) && id(o.payloadRef) && integer(o.timeoutMs, 1000, 86400000)
                ? { kind: o.kind, handler: o.handler, queue: o.queue, payloadRef: o.payloadRef, timeoutMs: o.timeoutMs } : null;
        case 'signal': return id(o.signal) && run(o.runId) && id(o.payloadRef)
            ? { kind: o.kind, signal: o.signal, runId: o.runId, payloadRef: o.payloadRef } : null;
        case 'cancel': return run(o.runId) ? { kind: o.kind, runId: o.runId } : null;
        case 'schedule-create':
        case 'schedule-update':
            return id(o.handler) && id(o.queue) && id(o.payloadRef) && integer(o.timeoutMs, 1000, 86400000)
                && integer(o.intervalMs, 1000, 31536000000) && o.intervalMs % 1000 === 0
                && integer(o.catchupMs, 10000, 86400000)
                && Object.keys(o).every(k => ['kind', 'handler', 'queue', 'payloadRef', 'timeoutMs', 'intervalMs', 'catchupMs', 'offsetMs', 'startAt', 'endAt', 'overlap'].includes(k))
                && (o.offsetMs === undefined || (integer(o.offsetMs, 0, o.intervalMs - 1) && o.offsetMs % 1000 === 0))
                && (o.startAt === undefined || instant(o.startAt)) && (o.endAt === undefined || instant(o.endAt))
                && (o.startAt === undefined || o.endAt === undefined || o.startAt < o.endAt)
                && (o.overlap === undefined || o.overlap === 'SKIP' || o.overlap === 'BUFFER_ONE')
                ? { kind: o.kind, handler: o.handler, queue: o.queue, payloadRef: o.payloadRef, timeoutMs: o.timeoutMs, intervalMs: o.intervalMs, catchupMs: o.catchupMs,
                    ...(o.offsetMs !== undefined ? { offsetMs: o.offsetMs } : {}), ...(o.startAt !== undefined ? { startAt: o.startAt } : {}), ...(o.endAt !== undefined ? { endAt: o.endAt } : {}), ...(o.overlap !== undefined ? { overlap: o.overlap } : {}) } : null;
        case 'schedule-pause':
        case 'schedule-resume':
        case 'schedule-delete': return { kind: o.kind };
        default: return null;
    }
}
export function resourceReference(scope, kind) {
    if (!scope || !id(scope.owner) || !id(scope.tenant) || !id(scope.resource))
        throw new Error('Invalid scope');
    return 'nl-v1-' + kind + '-' + digest([scope.owner, scope.tenant, scope.resource]);
}
export class Gateway {
    provider;
    host;
    registry;
    signals;
    #closed = false;
    constructor(provider, host, registry, signals) {
        this.provider = provider;
        this.host = host;
        this.registry = registry;
        this.signals = signals;
        this.registry = Object.freeze(Object.fromEntries(Object.entries(registry).map(([handler, queues]) => [handler, Object.freeze([...queues])])));
        this.signals = Object.freeze([...signals]);
    }
    async #time() { try {
        const t = await this.host.now();
        return typeof t === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(t) && Number.isFinite(Date.parse(t)) ? t : null;
    }
    catch {
        return null;
    } }
    async execute(c, input) {
        if (!validContext(c))
            throw new Error('Invalid operation context');
        // Snapshot only recognised fields before asynchronous authorisation.
        c = Object.freeze({ scope: Object.freeze({ owner: c.scope.owner, tenant: c.scope.tenant, resource: c.scope.resource }), revision: c.revision, correlation: c.correlation, operationId: c.operationId });
        const o = normalise(input);
        const reference = resourceReference(c.scope, o?.kind.startsWith('schedule-') ? 'schedule' : 'execution');
        const receipt = (disposition, code, runId) => Object.freeze({ operationId: c.operationId, correlation: c.correlation, revision: c.revision, reference, disposition, code, ...(runId && run(runId) ? { runId } : {}) });
        const report = (r) => { try {
            this.host.diagnostic?.({ code: r.code, correlation: r.correlation, disposition: r.disposition });
        }
        catch { /* optional diagnostics do not change result */ } return r; };
        if (!o)
            return report(receipt('rejected', 'invalid'));
        try {
            if (await this.host.authorise(c, o.kind) !== true)
                return report(receipt('rejected', 'forbidden'));
        }
        catch {
            return report(receipt('rejected', 'unavailable'));
        }
        if ('handler' in o && (!Object.hasOwn(this.registry, o.handler) || !this.registry[o.handler]?.includes(o.queue)))
            return report(receipt('rejected', 'unsupported'));
        if (o.kind === 'signal' && !this.signals.includes(o.signal))
            return report(receipt('rejected', 'unsupported'));
        if (this.#closed)
            return report(receipt('rejected', 'unavailable'));
        const fingerprint = digest([c.scope.owner, c.scope.tenant, c.scope.resource, c.revision, o]);
        let claim;
        try {
            claim = await this.host.ledger.claim(c, fingerprint);
        }
        catch {
            return report(receipt('unknown', 'uncertain'));
        }
        if (claim.state === 'conflict')
            return report(receipt('rejected', 'conflict'));
        if (claim.state === 'pending')
            return report(receipt('unknown', 'uncertain'));
        if (claim.state === 'recorded') {
            const r = claim.receipt;
            return r.reference === reference && r.operationId === c.operationId && r.revision === c.revision
                ? report(receipt(r.disposition, r.code, r.runId)) : report(receipt('unknown', 'uncertain'));
        }
        let result;
        try {
            const ack = await this.provider.execute(reference, o);
            result = receipt('accepted', 'accepted', ack.runId);
        }
        catch {
            result = receipt('unknown', 'uncertain');
        }
        try {
            await this.host.ledger.record(c, fingerprint, result);
        }
        catch {
            return report(receipt('unknown', 'uncertain'));
        }
        return report(result);
    }
    async reconcile(c, kind, runId) {
        if (!validContext(c) || !['execution', 'schedule'].includes(kind) || (runId !== undefined && !run(runId)))
            throw new Error('Invalid observation request');
        c = Object.freeze({ scope: Object.freeze({ owner: c.scope.owner, tenant: c.scope.tenant, resource: c.scope.resource }), revision: c.revision, operationId: c.operationId, correlation: c.correlation });
        const reference = resourceReference(c.scope, kind);
        const local = async (state) => ({ state, reference, observedAt: await this.#time(), source: 'gateway' });
        try {
            if (await this.host.authorise(c, 'observe') !== true)
                return local('denied');
        }
        catch {
            return local('unknown');
        }
        if (this.#closed)
            return local('unknown');
        try {
            const o = await this.provider.observe(reference, kind, runId);
            return o ? { state: 'observed', reference, observedAt: await this.#time(), source: 'provider', status: o.status, ...(o.runId && run(o.runId) ? { runId: o.runId } : {}) }
                : { state: 'absent', reference, observedAt: await this.#time(), source: 'provider' };
        }
        catch {
            return local('unknown');
        }
    }
    async readiness() {
        if (this.#closed)
            return { state: 'closed', observedAt: await this.#time() };
        try {
            await this.provider.readiness();
            return { state: 'ready', observedAt: await this.#time() };
        }
        catch {
            return { state: 'degraded', observedAt: await this.#time() };
        }
    }
    async close() { this.#closed = true; try {
        await this.provider.close();
    }
    catch {
        throw new Error('Gateway close incomplete');
    } }
}
