import { Client, Connection, WorkflowNotFoundError, ScheduleNotFoundError } from '@temporalio/client';
import { credentials } from './temporal-credentials.js';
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
