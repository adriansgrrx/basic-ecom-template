import { storeConfig } from '@tenant/store.config';
import { ArrowRight, ChevronDown, Menu, Search, X } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { fetchProducts } from '@/adapters/catalogAdapter';
import { EDITORIAL_EASE } from '@/components/motion/MotionPrimitives';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function StoreHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const { content } = useStoreContentStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headerBottom, setHeaderBottom] = useState(0);
  const [activeNav, setActiveNav] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const headerContainerRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [navOffset, setNavOffset] = useState(0);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);

  const showTierShowcase = Boolean(
    storeConfig.features.enableTierShowcase && storeConfig.tierShowcase
  );

  const navItems = content.navigation ?? storeConfig.navigation;
  const brandName = content.brandName || storeConfig.meta.brandName;
  const brandLogoUrl = content.brandLogoUrl?.trim() || '';

  const activeNavItem = useMemo(
    () => navItems.find((item) => item.label === activeNav && item.children?.length),
    [activeNav, navItems]
  );

  useEffect(() => {
    const updateOffset = () => {
      if (navRef.current && headerContainerRef.current) {
        const navRect = navRef.current.getBoundingClientRect();
        const containerRect = headerContainerRef.current.getBoundingClientRect();
        setNavOffset(Math.max(0, navRect.left - containerRect.left));
      }
    };
    updateOffset();
    window.addEventListener('resize', updateOffset);
    return () => window.removeEventListener('resize', updateOffset);
  }, [navItems, activeNav]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const syncHeaderBottom = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
        return;
      }
      if (headerRef.current) {
        setHeaderBottom(headerRef.current.getBoundingClientRect().bottom);
      }
    };
    syncHeaderBottom();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('resize', syncHeaderBottom);
    window.addEventListener('scroll', syncHeaderBottom, { passive: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('resize', syncHeaderBottom);
      window.removeEventListener('scroll', syncHeaderBottom);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    fetchProducts()
      .then((products) => {
        if (!active) return;
        const counts = new Map<string, number>();
        for (const product of products) {
          const category = product.category?.trim();
          if (category) {
            counts.set(category, (counts.get(category) ?? 0) + 1);
          }
        }
        const sorted = Array.from(counts.entries())
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([cat]) => cat)
          .slice(0, 8);
        setAvailableCategories(sorted);
      })
      .catch(() => {
        if (active) setAvailableCategories([]);
      });
    return () => {
      active = false;
    };
  }, [searchOpen]);

  const popularTerms = availableCategories;

  useEffect(() => {
    setActiveNav(null);
    setSearchOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!searchOpen && !activeNav && !mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setActiveNav(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchOpen, activeNav, mobileMenuOpen]);

  const toggleMobileMenu = () => {
    setActiveNav(null);
    setSearchOpen(false);
    if (!mobileMenuOpen && headerRef.current) {
      setHeaderBottom(headerRef.current.getBoundingClientRect().bottom);
    }
    setMobileMenuOpen((prev) => !prev);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    setSearchOpen(false);
    navigate(trimmed ? `/products?search=${encodeURIComponent(trimmed)}` : '/products');
  };

  const handleQuickSearch = (term: string) => {
    setSearchTerm(term);
    setSearchOpen(false);
    navigate(`/products?search=${encodeURIComponent(term)}`);
  };

  return (
    <>
      {(content.announcementText || showTierShowcase) && (
        <div
          className="w-full py-2.5 px-4 text-center text-xs tracking-wider font-normal text-foreground/80 border-b border-border"
          style={{ backgroundColor: 'var(--announcement-bg)' }}
        >
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-x-2.5 gap-y-1">
            <span>
              Want a storefront like this?{' '}
              <Link
                to="/plans"
                className="underline underline-offset-4 font-medium text-foreground hover:opacity-75 transition-opacity"
              >
                See available plans
              </Link>
            </span>
            {/* {content.announcementText && <span>{content.announcementText}</span>}
            {showTierShowcase && (
              <>
                {content.announcementText && (
                  <span className="hidden sm:inline text-foreground/30" aria-hidden="true">
                    |
                  </span>
                )}
              </>
            )} */}
          </div>
        </div>
      )}

      {(activeNavItem || searchOpen) && (
        <div
          className={`fixed inset-0 z-30 bg-black/20 ${
            searchOpen ? 'md:hidden' : 'hidden md:block'
          }`}
          onClick={() => {
            setActiveNav(null);
            setSearchOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      <header
        ref={headerRef}
        className="sticky top-0 z-[45] bg-background/95 backdrop-blur-sm border-b border-border"
        onMouseLeave={() => setActiveNav(null)}
      >
        <div
          ref={headerContainerRef}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 h-16 md:h-20 grid grid-cols-[1fr_auto_1fr] items-center"
        >
          <div className="justify-self-start flex items-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-slider"
              onClick={toggleMobileMenu}
              className="md:hidden -ml-2 min-h-[44px] min-w-[44px] [&_svg]:size-5"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>

            <Link
              to="/"
              onClick={(e) => {
                setActiveNav(null);
                setSearchOpen(false);
                if (location.pathname === '/') {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="hidden md:flex items-center text-base sm:text-xl tracking-[0.2em] font-bold text-foreground uppercase select-none whitespace-nowrap"
            >
              {brandLogoUrl ? (
                <img
                  src={brandLogoUrl}
                  alt={brandName}
                  className="h-7 sm:h-9 w-auto max-w-[170px] object-contain"
                />
              ) : (
                brandName
              )}
            </Link>
          </div>

          <div className="justify-self-center flex items-center">
            <Link
              to="/"
              onClick={(e) => {
                setActiveNav(null);
                setSearchOpen(false);
                setMobileMenuOpen(false);
                if (location.pathname === '/') {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              className="md:hidden flex items-center text-base sm:text-xl tracking-[0.2em] font-bold text-foreground uppercase select-none whitespace-nowrap"
            >
              {brandLogoUrl ? (
                <img
                  src={brandLogoUrl}
                  alt={brandName}
                  className="h-7 sm:h-9 w-auto max-w-[170px] object-contain"
                />
              ) : (
                brandName
              )}
            </Link>

            <nav
              ref={navRef}
              className="hidden md:flex items-center space-x-7 text-sm tracking-wide text-muted-foreground font-medium"
            >
              {navItems.map((item) =>
                item.children && item.children.length > 0 ? (
                  <Link
                    key={item.label}
                    to={item.href}
                    aria-expanded={activeNav === item.label}
                    onMouseEnter={() => setActiveNav(item.label)}
                    onFocus={() => setActiveNav(item.label)}
                    onClick={() => setActiveNav(null)}
                    className={`flex items-center gap-1 transition-colors focus:outline-none py-6 ${
                      activeNav === item.label
                        ? 'text-foreground'
                        : 'hover:text-foreground'
                    }`}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 opacity-60 transition-transform duration-200 ${
                        activeNav === item.label ? 'rotate-180 opacity-100' : ''
                      }`}
                    />
                  </Link>
                ) : (
                  <Link
                    key={item.label}
                    to={item.href}
                    onMouseEnter={() => setActiveNav(null)}
                    className="hover:text-foreground transition-colors py-6"
                  >
                    {item.label}
                  </Link>
                )
              )}
            </nav>
          </div>

          <div className="justify-self-end flex items-center gap-1 sm:gap-2.5 text-foreground shrink-0">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search products"
              aria-expanded={searchOpen}
              onClick={() => {
                setActiveNav(null);
                setMobileMenuOpen(false);
                setSearchOpen((prev) => !prev);
              }}
              className="-mr-2 md:mr-0 min-h-[44px] min-w-[44px]"
            >
              <Search className="w-5 h-5 stroke-[1.6]" />
            </Button>
          </div>
        </div>

        {activeNavItem && activeNavItem.children && (
          <div className="hidden md:block absolute left-0 right-0 top-full z-40 w-full bg-background border-b border-border shadow-md animate-in fade-in-0 slide-in-from-top-1 duration-150">
            <div className="max-w-7xl mx-auto py-6">
              <div
                className="flex flex-col items-start gap-2.5"
                style={{ paddingLeft: `${navOffset}px` }}
              >
                {activeNavItem.children
                  .filter(
                    (child) =>
                      !(
                        child.href === activeNavItem.href &&
                        child.label.toLowerCase().startsWith('all ')
                      )
                  )
                  .map((child) => (
                    <Link
                      key={child.label}
                      to={child.href}
                      onClick={() => setActiveNav(null)}
                      className="py-1 text-sm text-foreground/80 hover:text-foreground transition-colors"
                    >
                      {child.label}
                    </Link>
                  ))}
                <Link
                  to={activeNavItem.href}
                  onClick={() => setActiveNav(null)}
                  className="pt-2 mt-1 text-sm font-medium text-foreground hover:opacity-70 transition-opacity inline-flex items-center gap-1.5"
                >
                  <span>View All {activeNavItem.label}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}
        {searchOpen && (
          <div className="md:hidden absolute left-0 right-0 top-full z-40 w-full max-h-[80vh] overflow-y-auto bg-background border-b border-border shadow-lg animate-in fade-in-0 slide-in-from-top-1 duration-150">
            <div className="px-4 py-4 space-y-5">
              <form onSubmit={handleSearchSubmit} className="flex items-center gap-3">
                <div className="relative flex-1 min-w-0 flex items-center">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-4 pointer-events-none" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search"
                    className="w-full min-h-[44px] h-11 rounded-full bg-background border border-border pl-11 pr-10 text-sm focus-visible:ring-1 focus-visible:ring-foreground/30"
                    autoFocus
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-3 p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setSearchOpen(false)}
                  className="min-h-[44px] px-2 text-sm font-medium shrink-0"
                >
                  Cancel
                </Button>
              </form>

              {popularTerms.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-3">Categories</p>
                  <div className="flex flex-wrap gap-2">
                    {popularTerms.map((term) => (
                      <Button
                        key={term}
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleQuickSearch(term)}
                        className="rounded-full px-4 min-h-[36px] text-xs font-medium hover:bg-accent"
                      >
                        {term}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <AnimatePresence>
        {mobileMenuOpen && (
          <m.div
            id="mobile-nav-slider"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
            style={{ top: `${headerBottom}px` }}
            className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-background overflow-y-auto"
          >
            <nav className="px-6 py-4 flex flex-col">
              {!navItems.some((item) => item.href === '/products') && (
                <Link
                  to="/products"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[48px] py-3.5 border-b border-border flex items-center text-base font-medium text-foreground hover:opacity-75 transition-opacity"
                >
                  All Products
                </Link>
              )}
              <Accordion type="single" collapsible className="w-full">
                {navItems.map((item) =>
                  item.children && item.children.length > 0 ? (
                    <AccordionItem
                      key={item.label}
                      value={item.label}
                      className="border-b border-border"
                    >
                      <AccordionTrigger className="min-h-[48px] py-3.5 text-base font-medium text-foreground hover:no-underline hover:opacity-75">
                        {item.label}
                      </AccordionTrigger>
                      <AccordionContent className="pb-3 pt-0">
                        <div className="pl-3 flex flex-col border-l border-border">
                          {item.children
                            .filter(
                              (child) =>
                                !(
                                  child.href === item.href &&
                                  child.label.toLowerCase().startsWith('all ')
                                )
                            )
                            .map((child) => (
                              <Link
                                key={child.label}
                                to={child.href}
                                onClick={() => setMobileMenuOpen(false)}
                                className="min-h-[44px] py-2 flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
                              >
                                {child.label}
                              </Link>
                            ))}
                          <Link
                            to={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className="min-h-[44px] py-2 flex items-center gap-1.5 text-sm font-medium text-foreground hover:opacity-70 transition-opacity"
                          >
                            <span>View All {item.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ) : (
                    <Link
                      key={item.label}
                      to={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[48px] py-3.5 border-b border-border flex items-center text-base font-medium text-foreground hover:opacity-75 transition-opacity"
                    >
                      {item.label}
                    </Link>
                  )
                )}
              </Accordion>
            </nav>
          </m.div>
        )}
      </AnimatePresence>

      {searchOpen && (
        <div
          className="hidden md:flex fixed inset-0 z-50 flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Search catalog"
        >
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
            onClick={() => setSearchOpen(false)}
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-h-[90vh] overflow-y-auto bg-background border-b border-border shadow-lg animate-in fade-in-0 slide-in-from-top-2 duration-150">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 h-16 md:h-20 flex items-center justify-between gap-3 sm:gap-8">
              <Link
                to="/"
                onClick={() => setSearchOpen(false)}
                className="hidden sm:flex items-center text-base sm:text-xl tracking-[0.2em] font-bold text-foreground uppercase select-none whitespace-nowrap shrink-0"
              >
                {brandLogoUrl ? (
                  <img
                    src={brandLogoUrl}
                    alt={brandName}
                    className="h-7 sm:h-9 w-auto max-w-[170px] object-contain"
                  />
                ) : (
                  brandName
                )}
              </Link>

              <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0 max-w-3xl mx-auto">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-4 pointer-events-none" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search"
                    className="w-full min-h-[44px] h-11 rounded-full bg-muted/80 border-transparent pl-11 pr-10 text-sm focus-visible:ring-1 focus-visible:ring-foreground/30"
                    autoFocus
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-3 p-1.5 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </form>

              <Button
                type="button"
                variant="ghost"
                onClick={() => setSearchOpen(false)}
                className="min-h-[44px] px-3 text-sm font-medium shrink-0"
              >
                Cancel
              </Button>
            </div>

            {popularTerms.length > 0 && (
              <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-8 pt-2">
                <p className="text-xs font-medium text-muted-foreground mb-3">Categories</p>
                <div className="flex flex-wrap gap-2">
                  {popularTerms.map((term) => (
                    <Button
                      key={term}
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => handleQuickSearch(term)}
                      className="rounded-full px-4 min-h-[36px] text-xs font-medium hover:bg-accent"
                    >
                      {term}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
