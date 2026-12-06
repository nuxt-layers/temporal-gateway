import { fileURLToPath } from 'node:url'
import { defineNuxtConfig } from 'nuxt/config'

// The optional contribution must not cause Rollup to rewrite SDK CommonJS internals.
// Trace the actual compiled client entry for a self-contained Node server deployment.
const client = '@nuxt-layers/temporal-gateway/temporal/client'
const compiledClient = fileURLToPath(new URL('./dist/temporal-client.js', import.meta.url))
export default defineNuxtConfig({
  runtimeConfig: { public: { temporalGatewayPresentation: false } },
  nitro: {
    rollupConfig: { external: [client] },
    externals: { external: [client], traceInclude: [compiledClient] },
  },
})
