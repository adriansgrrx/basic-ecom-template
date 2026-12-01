import type { Product } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchProducts } from '@/adapters/catalogAdapter';
import { ProductCard } from '@/components/commerce/ProductCard';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { getInventoryStatus } from '@/lib/format';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function CollectionPage() {
  const { slug = '' } = useParams();
  const { content } = useStoreContentStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'in_stock'>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'price_asc' | 'price_desc'>('relevance');

  const collections = content.collections ?? storeConfig.collections;
  const collectionMeta = collections.find((c) => c.slug === slug);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProducts({ collection: slug })
      .then((items) => {
        if (active) setProducts(items);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      for (const c of p.colors) set.add(c);
    }
    return Array.from(set).sort();
  }, [products]);

  const filtered = useMemo(() => {
    let list = products.filter((p) => {
      if (availabilityFilter === 'in_stock') {
        if (getInventoryStatus(p).status === 'sold_out') return false;
      }
      if (colorFilter !== 'all' && !p.colors.includes(colorFilter)) {
        return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [products, availabilityFilter, colorFilter, sortBy]);

  return (
    <div>
      <section
        className="w-full py-16 sm:py-24 text-center px-6"
        style={{ backgroundColor: collectionMeta?.bannerColor ?? '#A99986' }}
      >
        <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
          {collectionMeta?.title ?? slug.replace(/-/g, ' ')}
        </h1>
        {collectionMeta?.description && (
          <p className="text-white/85 text-sm max-w-lg mx-auto mt-3">
            {collectionMeta.description}
          </p>
        )}
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-8 pb-24">
        <div className="mb-6">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/">Home</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link to="/products">Collections</Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{collectionMeta?.title ?? slug}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-3">
            <span className="text-xs text-muted-foreground hidden sm:inline">Filter:</span>
            <Select
              value={availabilityFilter}
              onValueChange={(v) => setAvailabilityFilter(v as 'all' | 'in_stock')}
            >
              <SelectTrigger className="w-full sm:w-[145px] min-h-[44px] rounded-sm text-xs">
                <SelectValue placeholder="Availability" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stock</SelectItem>
                <SelectItem value="in_stock">In Stock Only</SelectItem>
              </SelectContent>
            </Select>

            <Select value={colorFilter} onValueChange={setColorFilter}>
              <SelectTrigger className="w-full sm:w-[140px] min-h-[44px] rounded-sm text-xs">
                <SelectValue placeholder="Color" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Colors</SelectItem>
                {availableColors.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4">
            <Select
              value={sortBy}
              onValueChange={(v) => setSortBy(v as 'relevance' | 'price_asc' | 'price_desc')}
            >
              <SelectTrigger className="w-[165px] min-h-[44px] rounded-sm text-xs">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="relevance">Featured</SelectItem>
                <SelectItem value="price_asc">Price: Low to High</SelectItem>
                <SelectItem value="price_desc">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-xs text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-10 pt-8">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-3">
                <Skeleton className="aspect-[4/5] w-full rounded-none" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center space-y-4">
            <p className="text-sm text-muted-foreground">
              No products found in this collection.
            </p>
            <Button asChild variant="outline" className="min-h-[44px] rounded-sm text-xs">
              <Link to="/products">Browse All Products</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-10 pt-8">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} align="split" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
