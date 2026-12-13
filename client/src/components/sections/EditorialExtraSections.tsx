import { storeConfig } from '@tenant/store.config';
import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Reveal } from '@/components/motion/MotionPrimitives';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function EditorialExtraSections() {
  const { content } = useStoreContentStore();
  const [email, setEmail] = useState('');
  const [newsletterError, setNewsletterError] = useState('');
  const [isMarqueePaused, setIsMarqueePaused] = useState(false);

  const quoteCount = content.pressQuotes.length;
  const quotesHeading = content.pressQuotesTitle?.trim() || 'What People Say';
  const quotesSubtitle =
    content.pressQuotesSubtitle !== undefined
      ? content.pressQuotesSubtitle.trim()
      : (storeConfig.sections.pressQuotesSubtitle ?? '');

  const trackQuotes = useMemo(() => {
    if (quoteCount === 0) return [];
    const repeatCount = Math.max(1, Math.ceil(6 / quoteCount));
    return Array.from({ length: repeatCount }, () => content.pressQuotes).flat();
  }, [content.pressQuotes, quoteCount]);

  const marqueeDurationSeconds = Math.max(32, trackQuotes.length * 7);

  const handleNewsletter = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setNewsletterError('Enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setNewsletterError('Enter a valid email address.');
      return;
    }
    setNewsletterError('');
    toast.success('Subscribed.');
    setEmail('');
  };

  return (
    <>
      {storeConfig.features.enablePressQuotes && quoteCount > 0 && (
        <section
          className="py-14 md:py-20"
          aria-label={quotesHeading}
        >
          <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 text-center mb-10">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              {quotesHeading}
            </h2>
            {quotesSubtitle && (
              <p className="text-sm text-muted-foreground mt-2.5 max-w-xl mx-auto">
                {quotesSubtitle}
              </p>
            )}
          </Reveal>

          <Reveal delay={0.08}>
            <div
              className="relative max-w-7xl mx-auto overflow-hidden motion-reduce:overflow-x-auto"
            onMouseEnter={() => setIsMarqueePaused(true)}
            onMouseLeave={() => setIsMarqueePaused(false)}
            onTouchStart={() => setIsMarqueePaused(true)}
            onTouchEnd={() => setIsMarqueePaused(false)}
            onTouchCancel={() => setIsMarqueePaused(false)}
            onFocusCapture={() => setIsMarqueePaused(true)}
            onBlurCapture={() => setIsMarqueePaused(false)}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 sm:w-20 md:w-28 bg-gradient-to-r from-background to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 sm:w-20 md:w-28 bg-gradient-to-l from-background to-transparent"
            />

            <div
              className="flex w-max animate-marquee"
              style={
                {
                  '--marquee-duration': `${marqueeDurationSeconds}s`,
                  animationPlayState: isMarqueePaused ? 'paused' : 'running',
                } as CSSProperties
              }
            >
              {[0, 1].map((copyIndex) => (
                <div
                  key={copyIndex}
                  aria-hidden={copyIndex === 1}
                  className="flex shrink-0 items-stretch gap-4 sm:gap-5 pr-4 sm:pr-5"
                >
                  {trackQuotes.map((item, idx) => {
                    const subtitle =
                      item.role?.trim() ||
                      storeConfig.sections.pressQuotes.find((q) => q.source === item.source)
                        ?.role ||
                      '';
                    return (
                      <div
                        key={`${copyIndex}-${idx}`}
                        className="w-[280px] sm:w-[360px] shrink-0"
                      >
                        <Card className="h-full bg-muted/50 border border-border rounded-[var(--radius)] shadow-none">
                          <CardContent className="p-6 sm:p-8 h-full flex flex-col justify-between gap-6 text-left">
                            <div>
                              <span
                                aria-hidden="true"
                                className="block font-serif text-6xl sm:text-7xl leading-[0.65] -mb-1 text-foreground select-none"
                              >
                                “
                              </span>
                              <p className="text-sm sm:text-base font-medium leading-relaxed text-foreground">
                                {item.quote}
                              </p>
                            </div>
                            <div>
                              <p className="text-base font-semibold tracking-tight text-foreground">
                                {item.source}
                              </p>
                              {subtitle && (
                                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                  {subtitle}
                                </p>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          </Reveal>
        </section>
      )}

      {storeConfig.features.enableFaqSection && content.faqs.length > 0 && (
        <section id="faq" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16">
          <Separator className="mb-12" />
          <Reveal>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-center text-foreground mb-10">
              Frequently Asked Questions
            </h2>
          </Reveal>
          <Reveal delay={0.06}>
            <Accordion type="single" collapsible className="w-full">
              {content.faqs.map((faq, idx) => (
                <AccordionItem key={idx} value={`faq-${idx}`}>
                  <AccordionTrigger className="text-left text-sm sm:text-base font-medium py-5">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground leading-relaxed">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </section>
      )}

      {/* {storeConfig.features.enableNewsletter && (
        <section
          className="text-white py-20 px-6"
          style={{ backgroundColor: 'var(--footer-bg)' }}
        >
          <Reveal className="max-w-xl mx-auto text-center">
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-3">
              {content.newsletterTitle}
            </h2>
            <p className="text-sm text-white/70 mb-8">
              {content.newsletterSubtitle}
            </p>
            <form
              noValidate
              onSubmit={handleNewsletter}
              className="max-w-md mx-auto space-y-2"
            >
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-0">
                <Input
                  type="email"
                  required
                  aria-label="Email address"
                  aria-invalid={Boolean(newsletterError)}
                  aria-describedby={newsletterError ? 'newsletter-error' : undefined}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (newsletterError) setNewsletterError('');
                  }}
                  placeholder="Enter your email"
                  className={`w-full sm:flex-1 min-h-[44px] bg-transparent text-white placeholder:text-white/50 rounded-none focus-visible:ring-white/40 ${
                    newsletterError ? 'border-red-400' : 'border-white/25'
                  }`}
                />
                <Button
                  type="submit"
                  variant="secondary"
                  className="w-full sm:w-auto min-h-[44px] px-6 rounded-none text-xs font-semibold tracking-wider uppercase"
                >
                  Subscribe
                </Button>
              </div>
              {newsletterError && (
                <p id="newsletter-error" role="alert" className="text-xs text-red-300 text-left">
                  {newsletterError}
                </p>
              )}
            </form>
          </Reveal>
        </section>
      )} */}
    </>
  );
}
