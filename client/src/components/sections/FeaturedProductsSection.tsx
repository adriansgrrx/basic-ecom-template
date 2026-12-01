import type { Product } from '@shared/types';
import { Link } from 'react-router-dom';
import { ProductCard } from '@/components/commerce/ProductCard';
import { Reveal, StaggerGroup, StaggerItem } from '@/components/motion/MotionPrimitives';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useStoreContentStore } from '@/store/useStoreContentStore';

interface FeaturedProductsSectionProps {
  products: Product[];
  loading: boolean;
}

export function FeaturedProductsSection({ products, loading }: FeaturedProductsSectionProps) {
  const { content } = useStoreContentStore();

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-20 md:py-24">
      <Reveal className="text-center mb-14">
        <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground mb-3">
          {content.featuredTitle}
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
          {content.featuredSubtitle}
        </p>
      </Reveal>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-3">
              <Skeleton className="aspect-[4/5] w-full rounded-none" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        </div>
      ) : (
        <StaggerGroup
          stagger={0.06}
          className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-12"
        >
          {products.slice(0, 8).map((product) => (
            <StaggerItem key={product.id}>
              <ProductCard product={product} align="center" />
            </StaggerItem>
          ))}
        </StaggerGroup>
      )}

      <Reveal delay={0.1} className="mt-12 text-center">
        <Button
          variant="outline"
          asChild
          className="min-h-[44px] px-7 rounded-sm text-xs uppercase tracking-wider font-semibold"
        >
          <Link to="/products">View All Products</Link>
        </Button>
      </Reveal>
    </section>
  );
}
