import { createHandler } from '../_shared/handler.ts'
Deno.serve(createHandler('draft-comment', {
  env: key => Deno.env.get(key), fetch: globalThis.fetch.bind(globalThis), now: () => new Date(),
}))
