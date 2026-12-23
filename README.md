# Temporal Gateway

Framework-independent Node.js adapter for secured Temporal execution, technical scheduling, worker and connection lifecycle, durable operation claims and safe observations. An optional Nuxt workspace provides read-only operational visibility. Scheduler and source artefacts retain business timing, eligibility, effects and recovery decisions. Infrastructure owns Temporal deployment and credentials.

**Status:** the existing 0.1.0 development package has a narrower implementation. The proposed target contract is not implemented, released or operationally verified. Use [CONTRACT.md](CONTRACT.md) Appendix A for existing exports; new development and mocks use the target interface only after review. Do not import the proposed /v1 path from the current package.

For approved existing development consumption, select the exact reviewed package revision, Node >=26 and the host's accepted scoped Temporal, qualified Clock and authorisation bindings; Writer requires a durable host/source ledger. The core does not require Nuxt. The optional explicit /nuxt contribution requires approved UI and Theme Manager and a protected host Reader route; no automatic API or mutation surface. See the contract for existing and target integration, configuration, error and safety semantics.

- [Public contract](CONTRACT.md)
- [Infrastructure requirements](infrastructure-requirements.json) and [storage register](STORAGE-REGISTER.md)
- [Toolchain record](toolchain.json) — expected baseline for optional Nuxt development; not compatibility evidence
- [Resources](RESOURCES.md), [contributing](CONTRIBUTING.md), [change history](CHANGELOG.md)
