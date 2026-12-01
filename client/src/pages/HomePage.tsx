import type { Product } from '@shared/types';
import { useEffect, useState } from 'react';
import { fetchProducts } from '@/adapters/catalogAdapter';
import { BrandStorySection } from '@/components/sections/BrandStorySection';
import { CollectionsShowcaseSection } from '@/components/sections/CollectionsShowcaseSection';
import { EditorialExtraSections } from '@/components/sections/EditorialExtraSections';
import { FeaturedProductsSection } from '@/components/sections/FeaturedProductsSection';
import { HeroSection } from '@/components/sections/HeroSection';

export function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProducts({ featured: true })
      .then((items) => {
        if (active) setFeaturedProducts(items);
      })
      .catch(() => {
        if (active) setFeaturedProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <HeroSection />
      <FeaturedProductsSection products={featuredProducts} loading={loading} />
      <BrandStorySection />
      <CollectionsShowcaseSection />
      <EditorialExtraSections />
    </>
  );
}
