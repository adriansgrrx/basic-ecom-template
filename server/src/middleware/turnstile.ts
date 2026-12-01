import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { sendError } from '../utils/apiResponse';

export type TurnstileAction = 'checkout' | 'admin-login';

interface TurnstileSiteverifyResponse {
  success: boolean;
  hostname?: string;
  action?: string;
  'error-codes'?: string[];
}

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const SITEVERIFY_TIMEOUT_MS = 10_000;
const MAX_TOKEN_LENGTH = 2048;

// Official Cloudflare Turnstile dummy test secrets (development only)
const OFFICIAL_TEST_SECRETS = new Set([
  '1x0000000000000000000000000000000AA', // Always passes
  '2x0000000000000000000000000000000AA', // Always fails
  '3x0000000000000000000000000000000AA', // Yields token already spent
]);

let warnedDevBypass = false;

function getClientIp(req: Request): string {
  const cfIp = req.header('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const forwarded = req.header('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }

  return req.ip ?? '';
}

export function requireTurnstile(expectedAction: TurnstileAction) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const isProduction = env.nodeEnv === 'production';
    const secret = env.turnstileSecret;
    const expectedHostnames = new Set(env.turnstileHostnames);

    if (!secret) {
      if (!isProduction) {
        if (!warnedDevBypass) {
          warnedDevBypass = true;
          console.warn(
            '[turnstile] TURNSTILE_SECRET is not set in development — bypassing Turnstile verification.'
          );
        }
        next();
        return;
      }

      sendError(res, 'Security verification is not configured on the server.', 403);
      return;
    }

    const isOfficialTestSecret = !isProduction && OFFICIAL_TEST_SECRETS.has(secret);

    if (!isOfficialTestSecret && expectedHostnames.size === 0) {
      sendError(res, 'Security verification hostname allowlist is not configured.', 403);
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const token = body?.['cf-turnstile-response'];

    if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
      sendError(res, 'Please complete the security verification before submitting.', 403);
      return;
    }

    const params = new URLSearchParams({
      secret,
      response: token,
    });

    const clientIp = getClientIp(req);
    if (clientIp) {
      params.set('remoteip', clientIp);
    }

    let result: TurnstileSiteverifyResponse;
    try {
      const response = await fetch(SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
        body: params,
      });

      if (!response.ok) {
        throw new Error(`siteverify HTTP ${response.status}`);
      }

      result = (await response.json()) as TurnstileSiteverifyResponse;
    } catch {
      // Network error, timeout, non-2xx, or non-JSON response: fail closed.
      sendError(res, 'Security verification failed. Please try again.', 403);
      return;
    }

    if (!result.success) {
      sendError(res, 'Security verification failed. Please try again.', 403);
      return;
    }

    if (!isOfficialTestSecret) {
      const hostname = (result.hostname ?? '').trim().toLowerCase();
      if (result.action !== expectedAction || !expectedHostnames.has(hostname)) {
        sendError(res, 'Security verification mismatch. Please refresh and try again.', 403);
        return;
      }
    }

    next();
  };
}
