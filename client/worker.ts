interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: AssetsBinding;
  API_ORIGIN?: string;
  CANONICAL_HOST?: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const incomingUrl = new URL(request.url);
    const canonicalHost = env.CANONICAL_HOST?.trim().toLowerCase();

    if (
      canonicalHost &&
      !LOCAL_HOSTS.has(incomingUrl.hostname.toLowerCase()) &&
      incomingUrl.hostname.toLowerCase() !== canonicalHost
    ) {
      const redirectUrl = new URL(request.url);
      redirectUrl.protocol = 'https:';
      redirectUrl.hostname = canonicalHost;
      redirectUrl.port = '';
      return Response.redirect(redirectUrl.toString(), 301);
    }

    if (incomingUrl.pathname.startsWith('/api/')) {
      const apiOrigin = env.API_ORIGIN?.trim().replace(/\/+$/, '');
      if (!apiOrigin) {
        return new Response(
          JSON.stringify({
            success: false,
            message: 'API_ORIGIN environment variable is not configured on Cloudflare Worker',
          }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      const targetUrl = `${apiOrigin}${incomingUrl.pathname}${incomingUrl.search}`;
      const headers = new Headers(request.headers);
      headers.delete('host');

      const method = request.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';

      const upstreamResponse = await fetch(targetUrl, {
        method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: 'manual',
      });

      const responseHeaders = new Headers(upstreamResponse.headers);
      return new Response(upstreamResponse.body, {
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
        headers: responseHeaders,
      });
    }

    return env.ASSETS.fetch(request);
  },
};
