import { bindings, defineConfig } from 'cf/config'

// Cloudflare Workers config. Marketing pages stay static; /share/[token] and
// /play-review/[token] run in the Worker at request time. The Astro adapter
// adds the entry point and writes the deployable build to
// .cloudflare/output/v1, which `cf deploy` uploads.
export default defineConfig({
  worker: {
    name: 'union-webapp',
    compatibilityDate: '2026-05-18',
    // Required by @supabase/supabase-js, which imports node:* at runtime.
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    previewUrls: false,
    // Keep Workers Logs on in production: this is how the share-route 500
    // (Astro.locals.runtime.env removed in Astro 6) was diagnosed.
    observability: { enabled: true, headSamplingRate: 1 },
    env: {
      ASSETS: bindings.assets(),
      // Shared with the union-reviewer-otp-inbox Email Worker
      // (workers/reviewer-otp-inbox), which writes the latest sign-in code
      // for each address in OTP_ADDRESSES here, one key per address;
      // /play-review/[token] reads them all. The same namespace id on both
      // sides IS the channel between them.
      REVIEWER_OTP: bindings.kv({ id: '0995f183d14a4def886eee6dc2a0247b' }),
      SUPABASE_URL: bindings.secretsStoreSecret({
        storeId: '111de8a007cc4f76a2869e9ee8a2d67c',
        secretName: 'SUPABASE_URL',
      }),
      SUPABASE_ANON_KEY: bindings.secretsStoreSecret({
        storeId: '111de8a007cc4f76a2869e9ee8a2d67c',
        secretName: 'SUPABASE_ANON_KEY',
      }),
      // 60 requests a minute, per Cloudflare datacentre, per key (the share
      // route keys by CF-Connecting-IP). The namespace is any integer unique
      // within this account.
      SHARE_RATE_LIMIT: bindings.rateLimit({
        namespace: '1001',
        simple: { limit: 60, period: 60 },
      }),
    },
  },
})
