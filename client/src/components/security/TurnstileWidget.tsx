import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type TurnstileAction = 'checkout' | 'admin-login';

export interface TurnstileWidgetHandle {
  reset: () => void;
}

interface TurnstileRenderOptions {
  sitekey: string;
  action?: string;
  theme?: 'light' | 'dark' | 'auto';
  size?: 'normal' | 'flexible' | 'compact';
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
  'timeout-callback'?: () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-script';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

const rawSiteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? '';
export const TURNSTILE_SITE_KEY = rawSiteKey.trim();
export const isTurnstileRequired = Boolean(TURNSTILE_SITE_KEY) || import.meta.env.PROD;

let scriptLoadPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile requires a browser environment'));
  }

  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;

    const handleLoad = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        scriptLoadPromise = null;
        reject(new Error('Turnstile API did not initialize'));
      }
    };

    const handleError = () => {
      scriptLoadPromise = null;
      reject(new Error('Failed to load Cloudflare Turnstile script'));
    };

    if (existing) {
      existing.addEventListener('load', handleLoad, { once: true });
      existing.addEventListener('error', handleError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

interface TurnstileWidgetProps {
  action: TurnstileAction;
  onTokenChange: (token: string | null) => void;
  className?: string;
}

export const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  function TurnstileWidget({ action, onTokenChange, className }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const widgetIdRef = useRef<string | null>(null);
    const onTokenChangeRef = useRef(onTokenChange);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [loadError, setLoadError] = useState(false);

    useEffect(() => {
      onTokenChangeRef.current = onTokenChange;
    }, [onTokenChange]);

    useImperativeHandle(
      ref,
      () => ({
        reset: () => {
          onTokenChangeRef.current(null);
          setStatusMessage(null);
          if (widgetIdRef.current && window.turnstile) {
            try {
              window.turnstile.reset(widgetIdRef.current);
            } catch {
              // Ignore reset errors if widget was already removed
            }
          }
        },
      }),
      []
    );

    useEffect(() => {
      if (!TURNSTILE_SITE_KEY) {
        onTokenChangeRef.current(null);
        return;
      }

      let cancelled = false;

      loadTurnstileScript()
        .then((turnstile) => {
          if (cancelled || !containerRef.current) return;

          setLoadError(false);
          setStatusMessage(null);

          const widgetId = turnstile.render(containerRef.current, {
            sitekey: TURNSTILE_SITE_KEY,
            action,
            theme: 'light',
            size: 'flexible',
            callback: (token: string) => {
              setStatusMessage(null);
              onTokenChangeRef.current(token);
            },
            'expired-callback': () => {
              onTokenChangeRef.current(null);
              setStatusMessage('Verification expired. Please verify again.');
            },
            'timeout-callback': () => {
              onTokenChangeRef.current(null);
              setStatusMessage('Verification timed out. Please try again.');
            },
            'error-callback': () => {
              onTokenChangeRef.current(null);
              setStatusMessage('Verification failed. Please retry.');
            },
          });

          widgetIdRef.current = widgetId;
        })
        .catch(() => {
          if (cancelled) return;
          setLoadError(true);
          onTokenChangeRef.current(null);
        });

      return () => {
        cancelled = true;
        onTokenChangeRef.current(null);
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore cleanup errors
          }
          widgetIdRef.current = null;
        }
      };
    }, [action]);

    if (!TURNSTILE_SITE_KEY) {
      if (import.meta.env.PROD) {
        return (
          <p role="alert" className={cn('text-xs text-destructive', className)}>
            Security verification is not configured. Please contact the store owner.
          </p>
        );
      }
      return null;
    }

    return (
      <div className={cn('space-y-1.5', className)}>
        <div ref={containerRef} className="min-h-[65px] w-full" />
        {loadError && (
          <p role="alert" className="text-xs text-destructive">
            Unable to load security verification. Please disable blockers or refresh the page.
          </p>
        )}
        {statusMessage && !loadError && (
          <p role="alert" className="text-xs text-destructive">
            {statusMessage}
          </p>
        )}
      </div>
    );
  }
);
