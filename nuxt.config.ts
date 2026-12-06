import { defineNuxtConfig } from 'nuxt/config'

// Optional contribution only. Host explicitly mounts the public component and protects its routes.
// The Temporal Node SDK (especially the native worker and its bundler) is a server runtime dependency,
// not a Nuxt/Nitro source contribution. Keep these packages external to the Nitro bundle.
export default defineNuxtConfig({
  runtimeConfig: { public: { temporalGatewayPresentation: false } },
  nitro: { externals: { external: ['@temporalio/client', '@temporalio/worker', '@temporalio/activity'] } },
})
