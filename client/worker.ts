interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: AssetsBinding;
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

    return env.ASSETS.fetch(request);
  },
};
