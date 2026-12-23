# Resources

Normative project sources at the reviewed accepted architecture master revision (including merged PR #200):

- [Architecture instructions](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/AGENTS.md)
- [Development protocol](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/CONTRIBUTING.md)
- [Temporal Gateway design](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/adapters/temporal-gateway/adapters-record.md) and [artefact declaration](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/adapters/temporal-gateway/artefact.json)
- [Architecture, Engineering, TypeScript Package, Composition, Capability, Identity and Access, Security, Privacy and Presentation standards](https://github.com/nuxt-layers/architecture/tree/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/standards)
- [Accepted decisions](https://github.com/nuxt-layers/architecture/tree/a661957d87cdcc7532c4d16e17ced93048ba3bb7/docs/decisions): ADR-0008/0009/0011/0012/0013/0015/0016/0019/0021/0022 and applicable security and installation decisions
- [Infrastructure consumer contract](https://github.com/nuxt-layers/infrastructure/blob/master/CONTRACT.md): H2, role-scoped credentials, UTC and recovery
- [Development Tools contract](https://github.com/nuxt-layers-test/development-tools/blob/7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69/CONTRACT.md), [toolchain catalogue](https://github.com/nuxt-layers-test/development-tools/blob/7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69/toolchain-catalogue.json), [shared templates](https://github.com/nuxt-layers-test/development-tools/tree/7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69/docs)
- [Approved standards and resources](https://github.com/nuxt-layers/architecture/blob/a661957d87cdcc7532c4d16e17ced93048ba3bb7/RESOURCES.md)

Technical references (informative; actual behaviour is governed by CONTRACT.md and the selected compatible release):

- [Temporal TypeScript SDK](https://docs.temporal.io/develop/typescript) — workflows, activities, workers, scheduling, replay and cancellation.
- [Temporal self-hosted security](https://docs.temporal.io/self-hosted-guide/security) — transport, authentication and provider configuration.
- [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339) — canonical UTC interchange; [RFC 8446](https://www.rfc-editor.org/rfc/rfc8446) — TLS; [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) — host HTTP problems.
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) — governing 5 L2 and applicable L3; [WCAG 2.2](https://www.w3.org/TR/WCAG22/) — applicable AA presentation.
- [Nuxt](https://nuxt.com/docs/), [TypeScript](https://www.typescriptlang.org/docs/) and [Node.js](https://nodejs.org/docs/latest-v26.x/api/) — optional presentation and independent server runtime.
- [Baseline package](https://github.com/nuxt-layers/temporal-gateway/blob/fc19fa3cc808fc3b104f8ba1e5e9cb2e0d77f7f8/package.json) and [previous public contract](https://github.com/nuxt-layers/temporal-gateway/blob/fc19fa3cc808fc3b104f8ba1e5e9cb2e0d77f7f8/CONTRACT.md) — existing release candidate evidence, not authority for new requirements.

The current target contract follows the architecture design; the external references are not claims of current compatibility, certification or provider acceptance.

## Local shared-file synchronisation

CONTRIBUTING.md, .node-version, .npmrc and .gitignore are snapshots from Development Tools revision 7c6d160bf069d82a63b19903e1a210ab32dafced49ee3bd29082014108c8cd69 (CONTRIBUTING from docs, configuration from repository root). Review drift against the latest accepted catalogue and template revision and copy applicable files verbatim, retaining any justified repository-only ignore rules. Keep required dist outputs and lockfiles tracked. No remote runtime configuration. The .node-version already matches. Toolchain profile nuxt-layer-development covers optional presentation; headless consumption requires no framework. The catalogue expects vue-tsc 3.3.14 and framework-managed versions; the present package has no vue-tsc declaration, and the lockfile resolutions/compatibility have not been verified in this documentation-only exercise. Record and reconcile these with the first authorised toolchain synchronisation; no package or lockfile changes here.

## Merged owner-side contract reconciliation

- [architecture PR #200](https://github.com/nuxt-layers/architecture/pull/200)
- [authorisation PR #43](https://github.com/nuxt-layers/authorisation/pull/43)
- [scheduler PR #3](https://github.com/nuxt-layers/scheduler/pull/3)
- [logging PR #3](https://github.com/nuxt-layers/logging/pull/3)
- [audit PR #6](https://github.com/nuxt-layers/audit/pull/6)
- [infrastructure PR #57](https://github.com/nuxt-layers/infrastructure/pull/57)

All six upstream changes are merged. The toolchain declaration follows the latest accepted catalogue (no source revision pin, as required by current schema guidance); current development package remains untouched. Missing vue-tsc in the current candidate is a future implementation/toolchain adoption requirement, not a new baseline variation. Do not claim a tested lockfile/toolchain combination until the first authorised implementation synchronisation and G2–G4 verification. The existing root Node pin and engine-strict configuration are usable for the declared local Node baseline. SDK 1.24.0 is a candidate, not an accepted server tuple.
