import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StaggerGroup, StaggerItem } from '@/components/motion/MotionPrimitives';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function BrandStorySection() {
  const { content } = useStoreContentStore();

  return (
    <section className="bg-muted/60 py-16 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <StaggerGroup stagger={0.08} className="grid grid-cols-2 gap-3.5">
            {content.storyImages.slice(0, 4).map((src, idx) => (
              <StaggerItem key={idx} className="aspect-[4/5] overflow-hidden bg-secondary">
                <img
                  src={src}
                  alt={`${content.storyHeadline} ${idx + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              </StaggerItem>
            ))}
          </StaggerGroup>

          <StaggerGroup stagger={0.08} delayChildren={0.1} className="lg:pl-6 max-w-lg">
            <StaggerItem>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mb-5">
                {content.storyHeadline}
              </h2>
            </StaggerItem>
            <StaggerItem>
              <p className="text-muted-foreground text-sm leading-relaxed mb-8">
                {content.storyBody}
              </p>
            </StaggerItem>
            <StaggerItem>
              <Link
                to="/products"
                className="group inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-foreground hover:opacity-70 transition-opacity min-h-[44px]"
              >
                <span>{content.storyCtaLabel}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </StaggerItem>
          </StaggerGroup>
        </div>
      </div>
    </section>
  );
}
