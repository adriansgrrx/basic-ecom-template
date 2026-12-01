import type {
  CartItem,
  CreateOrderRequest,
  OrderDTO,
  Product,
  ProductVariant,
} from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { apiRequest } from '@/lib/api';
import { formatPrice, getAvailableStock } from '@/lib/format';
import { useCartStore } from '@/store/useCartStore';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export interface ProductActionInput {
  product: Product;
  variant?: ProductVariant;
  quantity: number;
}

export function executeAddToBagOrInquiry({
  product,
  variant,
  quantity,
}: ProductActionInput): 'social_opened' | 'added_to_bag' {
  if (storeConfig.features.checkoutMode === 'social_inquiry') {
    const content = useStoreContentStore.getState().content;
    const brandName = content.brandName || storeConfig.meta.brandName;
    const social = content.socialLinks ?? storeConfig.meta.socialLinks;
    const variantLabel = variant ? ` (${variant.size} / ${variant.color})` : '';
    const text = encodeURIComponent(
      `Hi ${brandName}! I would like to inquire about ${product.name}${variantLabel} — Qty: ${quantity} (${formatPrice(product.price)}).`
    );
    const baseUrl = social.messenger?.trim() || social.viber?.trim() || '#';
    const separator = baseUrl.includes('?') ? '&' : '?';
    window.open(`${baseUrl}${separator}text=${text}`, '_blank', 'noopener,noreferrer');
    return 'social_opened';
  }

  const maxAvailable = getAvailableStock(product, variant?.sku);
  const cartItem: CartItem = {
    productId: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    image: product.images[0] ?? '',
    variantSku: variant?.sku,
    size: variant?.size ?? product.sizes[0],
    color: variant?.color ?? product.colors[0],
    quantity,
    maxAvailable,
  };

  const store = useCartStore.getState();
  store.addItem(cartItem);
  store.openDrawer();
  return 'added_to_bag';
}

export async function submitCheckoutOrder(payload: CreateOrderRequest): Promise<OrderDTO> {
  return apiRequest<OrderDTO>('/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

function formatPaymentMethodForSummary(order: OrderDTO): string | null {
  if (!order.paymentMethod) return null;
  if (order.paymentMethod === 'CASH') {
    if (order.fulfillmentMethod === 'PICKUP') return 'Cash on Pickup';
    if (order.fulfillmentMethod === 'DELIVERY') return 'Cash on Delivery (COD)';
    return 'Cash';
  }
  const map: Record<string, string> = {
    GCASH: 'GCash',
    MAYA: 'Maya',
    CARD: 'Card',
    BANK_TRANSFER: 'Bank Transfer',
  };
  return map[order.paymentMethod] ?? order.paymentMethod;
}

export function buildMerchantOrderForwardUrl(order: OrderDTO): string | null {
  const social =
    useStoreContentStore.getState().content.socialLinks ?? storeConfig.meta.socialLinks;
  const baseUrl = social.messenger?.trim() || social.viber?.trim();
  if (!baseUrl) return null;

  const fulfillmentLabel =
    order.fulfillmentMethod === 'PICKUP'
      ? 'Store Pickup'
      : order.fulfillmentMethod === 'IN_STORE'
        ? 'In-Store Purchase'
        : 'Delivery';
  const paymentLabel = formatPaymentMethodForSummary(order);

  const lines = [
    `New Order: ${order.orderNumber}`,
    `Fulfillment: ${fulfillmentLabel}`,
    ...(paymentLabel ? [`Payment: ${paymentLabel}`] : []),
    `Name: ${order.customer.fullName}`,
    ...(order.customer.mobile ? [`Mobile: ${order.customer.mobile}`] : []),
    ...(order.fulfillmentMethod === 'PICKUP'
      ? order.pickupSchedule
        ? [`Preferred Pickup Schedule: ${order.pickupSchedule}`]
        : []
      : order.shippingAddress
        ? [
            `Address: ${order.shippingAddress.street}, Brgy. ${order.shippingAddress.barangay}, ${order.shippingAddress.city}, ${order.shippingAddress.province}`,
          ]
        : []),
    'Items:',
    ...order.items.map(
      (i) =>
        `- ${i.quantity}x ${i.name}${i.size || i.color ? ` (${[i.size, i.color].filter(Boolean).join(' / ')})` : ''} — ${formatPrice(i.price * i.quantity)}`
    ),
    `Total: ${formatPrice(order.total)}`,
  ];

  const text = encodeURIComponent(lines.join('\n'));
  const separator = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${separator}text=${text}`;
}
