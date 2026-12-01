import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal, StaggerGroup, StaggerItem } from '@/components/motion/MotionPrimitives';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function CollectionsShowcaseSection() {
  const { content } = useStoreContentStore();
  const collections = content.collections ?? [];

  if (collections.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-20">
      <Reveal>
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-center text-foreground mb-12">
          Shop Collections
        </h2>
      </Reveal>

      <StaggerGroup
        stagger={0.08}
        className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6"
      >
        {collections.map((col) => (
          <StaggerItem key={col.slug}>
            <Link
              to={`/collections/${col.slug}`}
              className="relative aspect-[4/5] group overflow-hidden bg-secondary block"
            >
              <img
                src={col.image}
                alt={col.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 text-white inline-flex items-center gap-2 font-medium text-sm md:text-base group-hover:underline underline-offset-4">
                <span>{col.title}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </div>
            </Link>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </section>
  );
}
