import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { CookieBanner } from '@/components/layout/CookieBanner';
import { StoreFooter } from '@/components/layout/StoreFooter';
import { StoreHeader } from '@/components/layout/StoreHeader';
import { initAnalytics, trackPageView } from '@/lib/analytics';
import { useStoreContentStore } from '@/store/useStoreContentStore';

interface StoreLayoutProps {
  children: ReactNode;
}

export function StoreLayout({ children }: StoreLayoutProps) {
  const fetchContent = useStoreContentStore((s) => s.fetchContent);
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    void fetchContent();
    initAnalytics();
  }, [fetchContent]);

  useEffect(() => {
    trackPageView(`${pathname}${search}`);
  }, [pathname, search]);

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search, hash]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <StoreHeader />
      <main className="flex-1">{children}</main>
      <StoreFooter />
      <CookieBanner />
    </div>
  );
}
