import type { InventoryStatus, Product } from '@shared/types';
import { storeConfig } from '@tenant/store.config';

export function formatPrice(amount: number): string {
  const formatted = new Intl.NumberFormat(storeConfig.meta.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${storeConfig.meta.currencySymbol}${formatted}`;
}

export function getAvailableStock(product: Product, variantSku?: string): number {
  if (product.hasVariants && product.variants.length > 0) {
    if (variantSku) {
      const match = product.variants.find((v) => v.sku === variantSku);
      if (!match) return 0;
      return Math.max(0, match.stockCount - match.reservedCount);
    }
    return product.variants.reduce(
      (sum, v) => sum + Math.max(0, v.stockCount - v.reservedCount),
      0
    );
  }
  return Math.max(0, product.stockCount - product.reservedCount);
}

export function getInventoryStatus(
  product: Product,
  variantSku?: string
): { status: InventoryStatus; available: number; label: string } {
  const available = getAvailableStock(product, variantSku);

  if (available <= 0) {
    return { status: 'sold_out', available: 0, label: 'Sold Out' };
  }

  if (available <= product.lowStockThreshold) {
    return {
      status: 'low_stock',
      available,
      label: storeConfig.features.showExactStockCount ? `Only ${available} Left` : 'Low Stock',
    };
  }

  return { status: 'available', available, label: 'In Stock' };
}
