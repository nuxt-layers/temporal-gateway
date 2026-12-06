import { defineNuxtConfig } from 'nuxt/config'

// Optional contribution only. Host explicitly mounts the public component and protects its routes.
export default defineNuxtConfig({ runtimeConfig: { public: { temporalGatewayPresentation: false } } })
