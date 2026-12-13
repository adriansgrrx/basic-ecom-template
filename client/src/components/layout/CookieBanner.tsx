import { storeConfig } from '@tenant/store.config';
import { X } from 'lucide-react';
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
      className="fixed bottom-4 inset-x-4 sm:bottom-6 sm:inset-x-6 z-40 pointer-events-none"
    >
      <div className="pointer-events-auto relative max-w-7xl mx-auto bg-background border border-border shadow-lg px-5 py-5 sm:px-8 sm:py-6 md:px-10 md:py-7">
        <button
          type="button"
          onClick={() => handleChoice('essential_only')}
          aria-label="Close cookie banner"
          className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5 md:gap-8 md:pr-8">
          <div className="space-y-1.5 pr-8 md:pr-0">
            <p className="text-base font-semibold text-foreground">
              Cookies &amp; Privacy
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We use essential storage for your bag and optional analytics to improve the store. See our{' '}
              <Link
                to="/privacy"
                className="text-foreground underline underline-offset-4 hover:opacity-70 transition-opacity"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleChoice('essential_only')}
              className="min-h-[44px] h-11 px-6 rounded-none text-sm font-medium sm:min-w-[140px]"
            >
              Essential Only
            </Button>
            <Button
              type="button"
              onClick={() => handleChoice('accepted')}
              className="min-h-[44px] h-11 px-6 rounded-none text-sm font-medium sm:min-w-[128px]"
            >
              Accept All
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
