import { storeConfig } from '@tenant/store.config';

export type CookieConsentStatus = 'accepted' | 'essential_only';

const CONSENT_STORAGE_KEY = 'store_cookie_consent_v1';

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  fbq?: ((...args: unknown[]) => void) & {
    callMethod?: (...args: unknown[]) => void;
    queue?: unknown[];
    loaded?: boolean;
    version?: string;
    push?: (...args: unknown[]) => void;
  };
  _fbq?: unknown;
}

let initialized = false;

export function getCookieConsent(): CookieConsentStatus | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (value === 'accepted' || value === 'essential_only') return value;
    return null;
  } catch {
    return null;
  }
}

export function setCookieConsent(status: CookieConsentStatus): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, status);
  } catch {
    // Ignore storage quota / private mode errors
  }
  if (status === 'accepted') {
    initAnalytics();
  }
}

function hasConfiguredAnalytics(): boolean {
  const analytics = storeConfig.analytics;
  if (!analytics) return false;
  return Boolean(
    analytics.ga4MeasurementId?.trim() ||
      analytics.metaPixelId?.trim() ||
      analytics.cloudflareBeaconToken?.trim()
  );
}

function canTrack(): boolean {
  if (!hasConfiguredAnalytics()) return false;
  if (storeConfig.features.enableCookieBanner === false) return true;
  return getCookieConsent() === 'accepted';
}

function loadGA4(measurementId: string): void {
  const w = window as AnalyticsWindow;
  if (document.getElementById('store-ga4-script')) return;

  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag(...args: unknown[]) {
    w.dataLayer?.push(args);
  };
  w.gtag('js', new Date());
  w.gtag('config', measurementId, { send_page_view: false });

  const script = document.createElement('script');
  script.id = 'store-ga4-script';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

function loadMetaPixel(pixelId: string): void {
  const w = window as AnalyticsWindow;
  if (document.getElementById('store-meta-pixel-script')) return;

  if (!w.fbq) {
    const fbqFn = function fbq(...args: unknown[]) {
      if (fbqFn.callMethod) {
        fbqFn.callMethod(...args);
      } else {
        fbqFn.queue?.push(args);
      }
    } as NonNullable<AnalyticsWindow['fbq']>;
    fbqFn.queue = [];
    fbqFn.loaded = true;
    fbqFn.version = '2.0';
    fbqFn.push = fbqFn;
    w.fbq = fbqFn;
    w._fbq = fbqFn;
  }

  const script = document.createElement('script');
  script.id = 'store-meta-pixel-script';
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  w.fbq('init', pixelId);
}

function loadCloudflareBeacon(token: string): void {
  if (document.getElementById('store-cf-beacon-script')) return;
  const script = document.createElement('script');
  script.id = 'store-cf-beacon-script';
  script.defer = true;
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-cf-beacon', JSON.stringify({ token }));
  document.head.appendChild(script);
}

export function initAnalytics(): void {
  if (typeof window === 'undefined' || initialized || !canTrack()) return;

  const ga4Id = storeConfig.analytics?.ga4MeasurementId?.trim();
  const metaPixelId = storeConfig.analytics?.metaPixelId?.trim();
  const cfToken = storeConfig.analytics?.cloudflareBeaconToken?.trim();

  if (ga4Id) loadGA4(ga4Id);
  if (metaPixelId) loadMetaPixel(metaPixelId);
  if (cfToken) loadCloudflareBeacon(cfToken);

  initialized = true;
}

export function trackPageView(path: string): void {
  if (typeof window === 'undefined' || !canTrack()) return;
  if (!initialized) initAnalytics();

  const w = window as AnalyticsWindow;
  const ga4Id = storeConfig.analytics?.ga4MeasurementId?.trim();
  if (ga4Id && w.gtag) {
    w.gtag('event', 'page_view', {
      page_path: path,
      page_location: window.location.href,
      page_title: document.title,
    });
  }
  if (storeConfig.analytics?.metaPixelId?.trim() && w.fbq) {
    w.fbq('track', 'PageView');
  }
}

export function trackAddToCart(params: {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}): void {
  if (typeof window === 'undefined' || !canTrack()) return;
  const w = window as AnalyticsWindow;
  const currency = storeConfig.meta.currencyCode;
  const value = params.price * params.quantity;

  if (w.gtag) {
    w.gtag('event', 'add_to_cart', {
      currency,
      value,
      items: [
        {
          item_id: params.productId,
          item_name: params.name,
          price: params.price,
          quantity: params.quantity,
        },
      ],
    });
  }
  if (w.fbq) {
    w.fbq('track', 'AddToCart', {
      content_ids: [params.productId],
      content_name: params.name,
      content_type: 'product',
      currency,
      value,
    });
  }
}

export function trackPurchase(params: {
  orderNumber: string;
  total: number;
  itemCount: number;
}): void {
  if (typeof window === 'undefined' || !canTrack()) return;
  const w = window as AnalyticsWindow;
  const currency = storeConfig.meta.currencyCode;

  if (w.gtag) {
    w.gtag('event', 'purchase', {
      transaction_id: params.orderNumber,
      currency,
      value: params.total,
    });
  }
  if (w.fbq) {
    w.fbq('track', 'Purchase', {
      currency,
      value: params.total,
      num_items: params.itemCount,
    });
  }
}
