import type { Product } from '@shared/types';
import fallbackCatalog from '@tenant/fallback.catalog.json';
import { storeConfig } from '@tenant/store.config';
import { apiRequest } from '@/lib/api';

export interface ProductQueryParams {
  category?: string;
  collection?: string;
  color?: string;
  size?: string;
  search?: string;
  featured?: boolean;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'newest';
  minPrice?: number;
  maxPrice?: number;
}

function getFallbackProducts(): Product[] {
  return fallbackCatalog as Product[];
}

function filterFallbackProducts(items: Product[], params?: ProductQueryParams): Product[] {
  let result = items.filter((p) => p.isActive);

  if (params?.collection) {
    const target = params.collection.toLowerCase();
    result = result.filter((p) => p.collectionSlug.toLowerCase() === target);
  }

  if (params?.category) {
    const cats = params.category
      .split(',')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    if (cats.length > 0) {
      result = result.filter((p) => cats.includes(p.category.toLowerCase()));
    }
  }

  if (params?.color) {
    const colors = params.color
      .split(',')
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    if (colors.length > 0) {
      result = result.filter((p) =>
        p.colors.some((pc) => colors.includes(pc.toLowerCase()))
      );
    }
  }

  if (params?.size) {
    const sizes = params.size
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (sizes.length > 0) {
      result = result.filter((p) => p.sizes.some((ps) => sizes.includes(ps.toLowerCase())));
    }
  }

  if (params?.featured) {
    result = result.filter((p) => p.isFeatured);
  }

  if (params?.search) {
    const q = params.search.trim().toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }

  if (typeof params?.minPrice === 'number') {
    result = result.filter((p) => p.price >= params.minPrice!);
  }

  if (typeof params?.maxPrice === 'number') {
    result = result.filter((p) => p.price <= params.maxPrice!);
  }

  if (params?.sort === 'price_asc') {
    result = [...result].sort((a, b) => a.price - b.price);
  } else if (params?.sort === 'price_desc') {
    result = [...result].sort((a, b) => b.price - a.price);
  }

  return result;
}

export async function fetchProducts(params?: ProductQueryParams): Promise<Product[]> {
  if (!storeConfig.features.useDatabaseCMS) {
    return filterFallbackProducts(getFallbackProducts(), params);
  }

  const searchParams = new URLSearchParams();
  if (params?.category) searchParams.set('category', params.category);
  if (params?.collection) searchParams.set('collection', params.collection);
  if (params?.color) searchParams.set('color', params.color);
  if (params?.size) searchParams.set('size', params.size);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.featured) searchParams.set('featured', 'true');
  if (params?.sort) searchParams.set('sort', params.sort);
  if (typeof params?.minPrice === 'number') searchParams.set('minPrice', String(params.minPrice));
  if (typeof params?.maxPrice === 'number') searchParams.set('maxPrice', String(params.maxPrice));

  const qs = searchParams.toString();
  return apiRequest<Product[]>(`/products${qs ? `?${qs}` : ''}`);
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  if (!storeConfig.features.useDatabaseCMS) {
    return getFallbackProducts().find((p) => p.slug === slug && p.isActive) ?? null;
  }

  return apiRequest<Product>(`/products/${encodeURIComponent(slug)}`);
}
