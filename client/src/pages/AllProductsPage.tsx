import type { Product } from '@shared/types';
import { SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchProducts } from '@/adapters/catalogAdapter';
import { ProductCard } from '@/components/commerce/ProductCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useStoreContentStore } from '@/store/useStoreContentStore';
import { storeConfig } from '@tenant/store.config';

const FALLBACK_CATEGORY_GROUPS: Record<string, string[]> = {
  Tops: ['Long Sleeves', 'Sweatshirts', 'Jackets', 'T-Shirts', 'Hoodies', 'Bras'],
  Bottoms: ['Joggers', 'Shorts', 'Leggings'],
};

export function AllProductsPage() {
  const { content } = useStoreContentStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const initialCategory = searchParams.get('category') ?? '';
  const initialSearch = searchParams.get('search') ?? '';

  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialCategory ? initialCategory.split(',').filter(Boolean) : []
  );
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'relevance' | 'price_asc' | 'price_desc' | 'newest'>(
    'relevance'
  );

  useEffect(() => {
    setSearchQuery(searchParams.get('search') ?? '');
    const catParam = searchParams.get('category');
    setSelectedCategories(catParam ? catParam.split(',').filter(Boolean) : []);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProducts()
      .then((items) => {
        if (active) setAllProducts(items);
      })
      .catch(() => {
        if (active) setAllProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const facets = useMemo(() => {
    const categories = new Map<string, number>();
    const colors = new Map<string, number>();
    const sizes = new Map<string, number>();

    for (const product of allProducts) {
      categories.set(product.category, (categories.get(product.category) ?? 0) + 1);
      for (const c of product.colors) {
        colors.set(c, (colors.get(c) ?? 0) + 1);
      }
      for (const s of product.sizes) {
        sizes.set(s, (sizes.get(s) ?? 0) + 1);
      }
    }

    return {
      categories: Array.from(categories.entries()).sort((a, b) => a[0].localeCompare(b[0])),
      colors: Array.from(colors.entries()).sort((a, b) => a[0].localeCompare(b[0])),
      sizes: Array.from(sizes.entries()),
    };
  }, [allProducts]);

  const categoryGroups = useMemo(() => {
    const groups: Record<string, Set<string>> = {};
    for (const [k, vals] of Object.entries(FALLBACK_CATEGORY_GROUPS)) {
      groups[k] = new Set(vals);
    }
    const navItems = content.navigation ?? storeConfig.navigation;
    for (const item of navItems) {
      if (!item.children?.length) continue;
      const groupSet = groups[item.label] ?? new Set<string>();
      for (const child of item.children) {
        const queryIndex = child.href.indexOf('category=');
        if (queryIndex !== -1) {
          const rawCat = child.href.slice(queryIndex + 'category='.length).split('&')[0];
          const decoded = decodeURIComponent(rawCat.replace(/\+/g, ' ')).trim();
          if (decoded && decoded.toLowerCase() !== item.label.toLowerCase()) {
            groupSet.add(decoded);
          }
        }
      }
      if (groupSet.size > 0) {
        groups[item.label] = groupSet;
      }
    }
    return groups;
  }, [content.navigation]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = allProducts.filter((p) => {
      if (q) {
        const matchesText =
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        if (!matchesText) return false;
      }

      if (selectedCategories.length > 0 && !selectedCategories.includes(p.category)) {
        const matchesGroup = selectedCategories.some((sel) =>
          categoryGroups[sel]?.has(p.category)
        );
        if (!matchesGroup) return false;
      }

      if (
        selectedColors.length > 0 &&
        !p.colors.some((c) => selectedColors.includes(c))
      ) {
        return false;
      }

      if (
        selectedSizes.length > 0 &&
        !p.sizes.some((s) => selectedSizes.includes(s))
      ) {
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
  }, [allProducts, searchQuery, selectedCategories, selectedColors, selectedSizes, sortBy, categoryGroups]);

  const toggleItem = (value: string, current: string[], setter: (next: string[]) => void) => {
    if (current.includes(value)) {
      setter(current.filter((v) => v !== value));
    } else {
      setter([...current, value]);
    }
  };

  const clearSearchQuery = () => {
    setSearchQuery('');
    const next = new URLSearchParams(searchParams);
    next.delete('search');
    setSearchParams(next);
  };

  const removeCategoryFilter = (category: string) => {
    const updated = selectedCategories.filter((v) => v !== category);
    setSelectedCategories(updated);
    const next = new URLSearchParams(searchParams);
    if (updated.length > 0) {
      next.set('category', updated.join(','));
    } else {
      next.delete('category');
    }
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedColors([]);
    setSelectedSizes([]);
    setSearchQuery('');
    setSearchParams({});
  };

  const hasActiveFilters =
    selectedCategories.length > 0 ||
    selectedColors.length > 0 ||
    selectedSizes.length > 0 ||
    Boolean(searchQuery.trim());

  const renderFilterSidebar = (includeSearch: boolean) => (
    <div className="space-y-8">
      {includeSearch && (
        <>
          <div>
            <Label htmlFor="catalog-search" className="text-xs font-semibold uppercase tracking-wider">
              Search
            </Label>
            <Input
              id="catalog-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="mt-2 min-h-[44px] rounded-sm text-xs"
            />
          </div>

          <Separator />
        </>
      )}

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
          Category
        </h3>
        <div className="space-y-2.5">
          {facets.categories.map(([cat, count]) => (
            <div key={cat} className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <Checkbox
                  checked={selectedCategories.includes(cat)}
                  onCheckedChange={() =>
                    toggleItem(cat, selectedCategories, setSelectedCategories)
                  }
                />
                <span className="text-foreground/85">{cat}</span>
              </label>
              <span className="text-muted-foreground">{count}</span>
            </div>
          ))}
        </div>
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
          Color
        </h3>
        <div className="space-y-2.5">
          {facets.colors.map(([color, count]) => (
            <div key={color} className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <Checkbox
                  checked={selectedColors.includes(color)}
                  onCheckedChange={() =>
                    toggleItem(color, selectedColors, setSelectedColors)
                  }
                />
                <span className="text-foreground/85">{color}</span>
              </label>
              <span className="text-muted-foreground">{count}</span>
            </div>
          ))}
        </div>
      </div>

      <Separator />

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">
          Size
        </h3>
        <div className="space-y-2.5">
          {facets.sizes.map(([size, count]) => (
            <div key={size} className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <Checkbox
                  checked={selectedSizes.includes(size)}
                  onCheckedChange={() => toggleItem(size, selectedSizes, setSelectedSizes)}
                />
                <span className="text-foreground/85">{size}</span>
              </label>
              <span className="text-muted-foreground">{count}</span>
            </div>
          ))}
        </div>
      </div>

      {hasActiveFilters && (
        <Button
          variant="outline"
          onClick={clearAllFilters}
          className="w-full min-h-[44px] rounded-sm text-xs uppercase tracking-wider"
        >
          Reset Filters
        </Button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 pt-10 pb-24">
      <div className="flex flex-wrap items-center gap-3 mb-10">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          All Products
        </h1>

        {searchQuery.trim() && (
          <Badge
            variant="secondary"
            className="gap-1.5 px-3 py-1 rounded-sm text-xs font-medium"
          >
            <span className="text-foreground">{searchQuery.trim()}</span>
            <button
              type="button"
              aria-label="Clear search filter"
              onClick={clearSearchQuery}
              className="ml-0.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </Badge>
        )}

        {selectedCategories.map((c) => (
          <Badge
            key={c}
            variant="secondary"
            className="gap-1.5 px-3 py-1 rounded-sm text-xs font-medium"
          >
            <span className="text-foreground">{c}</span>
            <button
              type="button"
              aria-label={`Remove ${c} filter`}
              onClick={() => removeCategoryFilter(c)}
              className="ml-0.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </Badge>
        ))}

        {selectedColors.map((c) => (
          <Badge
            key={c}
            variant="secondary"
            className="gap-1.5 px-3 py-1 rounded-sm text-xs font-medium"
          >
            <span className="text-foreground">{c}</span>
            <button
              type="button"
              aria-label={`Remove ${c} filter`}
              onClick={() => toggleItem(c, selectedColors, setSelectedColors)}
              className="ml-0.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </Badge>
        ))}

        {selectedSizes.map((s) => (
          <Badge
            key={s}
            variant="secondary"
            className="gap-1.5 px-3 py-1 rounded-sm text-xs font-medium"
          >
            <span className="text-foreground">{s}</span>
            <button
              type="button"
              aria-label={`Remove ${s} filter`}
              onClick={() => toggleItem(s, selectedSizes, setSelectedSizes)}
              className="ml-0.5 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </Badge>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <aside className="hidden lg:block lg:col-span-3">
          <h2 className="text-xs font-bold tracking-wider text-foreground uppercase mb-6">
            Filters
          </h2>
          {renderFilterSidebar(true)}
        </aside>

        <section className="lg:col-span-9">
          <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b border-border">
            <div className="flex items-center gap-3">
              <Sheet>
                <SheetTrigger asChild>
                  <Button
                    variant="outline"
                    className="lg:hidden min-h-[44px] px-4 rounded-sm text-xs font-medium gap-2"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filters</span>
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[300px] overflow-y-auto bg-background">
                  <SheetHeader className="text-left pb-4">
                    <SheetTitle className="text-xs font-bold uppercase tracking-wider">
                      Filters
                    </SheetTitle>
                  </SheetHeader>
                  {renderFilterSidebar(false)}
                </SheetContent>
              </Sheet>
              <span className="text-xs font-medium text-muted-foreground">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground hidden sm:inline">Sort by:</span>
              <Select
                value={sortBy}
                onValueChange={(val) =>
                  setSortBy(val as 'relevance' | 'price_asc' | 'price_desc' | 'newest')
                }
              >
                <SelectTrigger className="w-[140px] sm:w-[170px] min-h-[44px] rounded-sm text-xs">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="relevance">Relevance</SelectItem>
                  <SelectItem value="price_asc">Price: Low to High</SelectItem>
                  <SelectItem value="price_desc">Price: High to Low</SelectItem>
                  <SelectItem value="newest">Newest</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-10">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="space-y-3">
                  <Skeleton className="aspect-[4/5] w-full rounded-none" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-20 text-center space-y-4">
              <p className="text-sm text-muted-foreground">
                No products match your selected filters.
              </p>
              <Button
                variant="outline"
                onClick={clearAllFilters}
                className="min-h-[44px] rounded-sm text-xs uppercase tracking-wider"
              >
                Clear All Filters
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-10">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} align="split" />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
