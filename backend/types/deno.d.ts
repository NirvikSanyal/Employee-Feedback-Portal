// Minimal runtime surface for checking with the frontend TypeScript installation.
// The real Deno checker also validates these entry points when Deno is installed.
declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Response | Promise<Response>): unknown
}
