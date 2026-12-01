import type { Product, ProductVariant } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { formatPrice } from '@/lib/format';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export interface ProductActionInput {
  product: Product;
  variant?: ProductVariant;
  size?: string;
  color?: string;
  quantity: number;
}

export function executeAddToBagOrInquiry({
  product,
  variant,
  size,
  color,
  quantity,
}: ProductActionInput): 'social_opened' {
  const content = useStoreContentStore.getState().content;
  const brandName = content.brandName || storeConfig.meta.brandName;
  const social = content.socialLinks ?? storeConfig.meta.socialLinks;
  const resolvedSize = variant?.size ?? size;
  const resolvedColor = variant?.color ?? color;
  const variantParts = [resolvedSize, resolvedColor].filter(Boolean);
  const variantLabel = variantParts.length > 0 ? ` (${variantParts.join(' / ')})` : '';
  const text = encodeURIComponent(
    `Hi ${brandName}! I would like to inquire about ${product.name}${variantLabel} — Qty: ${quantity} (${formatPrice(product.price)}).`
  );
  const baseUrl = social.messenger?.trim() || social.viber?.trim() || '#';
  const separator = baseUrl.includes('?') ? '&' : '?';
  window.open(`${baseUrl}${separator}text=${text}`, '_blank', 'noopener,noreferrer');
  return 'social_opened';
}
