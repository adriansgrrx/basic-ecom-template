import { storeConfig } from '@tenant/store.config';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  getCookieConsent,
  setCookieConsent,
  trackPageView,
  type CookieConsentStatus,
} from '@/lib/analytics';

export function CookieBanner() {
  const { pathname, search } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (storeConfig.features.enableCookieBanner === false) {
      setVisible(false);
      return;
    }
    setVisible(getCookieConsent() === null);
  }, []);

  if (!visible || pathname.startsWith('/admin')) {
    return null;
  }

  const handleChoice = (status: CookieConsentStatus) => {
    setCookieConsent(status);
    setVisible(false);
    if (status === 'accepted') {
      trackPageView(`${pathname}${search}`);
    }
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-40 max-w-md bg-background border border-border shadow-lg rounded-sm p-4 sm:p-5 space-y-3.5"
    >
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
          Cookies &amp; Privacy
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          We use essential storage for your bag and optional analytics to improve the store. See our{' '}
          <Link to="/privacy" className="text-foreground underline underline-offset-4 hover:opacity-70">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <Button
          type="button"
          onClick={() => handleChoice('accepted')}
          className="flex-1 min-h-[44px] rounded-sm text-xs font-semibold uppercase tracking-wider"
        >
          Accept All
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleChoice('essential_only')}
          className="flex-1 min-h-[44px] rounded-sm text-xs font-semibold uppercase tracking-wider"
        >
          Essential Only
        </Button>
      </div>
    </aside>
  );
}
