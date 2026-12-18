import { createHandler } from '../_shared/handler.ts'
Deno.serve(createHandler('growth-summary', {
  env: key => Deno.env.get(key), fetch: globalThis.fetch.bind(globalThis), now: () => new Date(),
}))
