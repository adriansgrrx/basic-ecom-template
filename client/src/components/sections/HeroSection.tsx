import { storeConfig } from '@tenant/store.config';
import { m } from 'motion/react';
import { Link } from 'react-router-dom';
import { EDITORIAL_EASE, StaggerGroup, StaggerItem } from '@/components/motion/MotionPrimitives';
import { Button } from '@/components/ui/button';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function HeroSection() {
  const { content, loaded, hasCachedContent } = useStoreContentStore();
  const canRenderHeroImage =
    !storeConfig.features.useDatabaseCMS || loaded || hasCachedContent;

  return (
    <section className="relative w-full min-h-[calc(100svh-6.5rem)] md:min-h-[calc(100svh-7.25rem)] bg-secondary overflow-hidden flex items-center justify-center">
      {canRenderHeroImage && content.heroImage && (
        <m.img
          src={content.heroImage}
          alt={content.heroHeadline}
          initial={{ opacity: 0.85, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: EDITORIAL_EASE }}
          className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.92]"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-white/15 via-white/10 to-black/25" />

      <StaggerGroup
        trigger="mount"
        stagger={0.09}
        delayChildren={0.08}
        className="relative z-10 text-center px-6 max-w-2xl mx-auto flex flex-col items-center"
      >
        <StaggerItem y={16} duration={0.6}>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-foreground mb-4">
            {content.heroHeadline}
          </h1>
        </StaggerItem>
        <StaggerItem y={14} duration={0.55}>
          <p className="text-foreground/85 text-sm md:text-base mb-8 max-w-lg font-normal leading-relaxed">
            {content.heroSubheadline}
          </p>
        </StaggerItem>
        <StaggerItem y={12} duration={0.5}>
          <Button
            asChild
            className="min-h-[44px] px-7 py-3 rounded-sm text-xs font-medium tracking-wider uppercase shadow-sm"
          >
            <Link to={content.heroCtaHref}>{content.heroCtaLabel}</Link>
          </Button>
        </StaggerItem>
      </StaggerGroup>
    </section>
  );
}
