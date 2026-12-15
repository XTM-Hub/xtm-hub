// Runs once when the Next.js server starts, before it serves a request.
export async function register() {
  const { registerInternalResponseHeadersFilter } =
    await import('@/utils/middleware/internal-response-headers.util');
  registerInternalResponseHeadersFilter();
}
