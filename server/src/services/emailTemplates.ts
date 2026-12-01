import type { OrderDTO, OrderStatus, PaymentMethod } from '../../../shared/types';

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  GCASH: 'GCash',
  MAYA: 'Maya',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank Transfer',
};

function formatPaymentLabel(order: OrderDTO): string | null {
  if (!order.paymentMethod) return null;
  if (order.paymentMethod === 'CASH') {
    if (order.fulfillmentMethod === 'PICKUP') return 'Cash on Pickup';
    if (order.fulfillmentMethod === 'DELIVERY') return 'Cash on Delivery (COD)';
    return 'Cash';
  }
  return PAYMENT_METHOD_LABELS[order.paymentMethod];
}

function formatFulfillmentLabel(order: OrderDTO): string {
  if (order.fulfillmentMethod === 'PICKUP') return 'Store Pickup';
  if (order.fulfillmentMethod === 'IN_STORE') return 'In-Store Purchase';
  return 'Delivery';
}

export interface EmailBrandContext {
  brandName: string;
  brandLogoUrl?: string;
  supportEmail: string;
  businessAddress?: string;
  currencySymbol: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amount: number, symbol: string): string {
  return `${symbol}${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatAddress(order: OrderDTO): string {
  if (!order.shippingAddress) {
    return 'In-Store / Physical Purchase';
  }
  const { street, barangay, city, province, landmarks } = order.shippingAddress;
  const base = `${street}, Brgy. ${barangay}, ${city}, ${province}`;
  return landmarks ? `${base} (Landmark: ${landmarks})` : base;
}

function renderItemsHtml(order: OrderDTO, symbol: string): string {
  return order.items
    .map((item) => {
      const variant = [item.size, item.color].filter(Boolean).join(' / ');
      const lineTotal = formatMoney(item.price * item.quantity, symbol);
      return `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #e5e5e5;font-size:14px;color:#121212;">
            <strong>${escapeHtml(item.name)}</strong>
            ${variant ? `<div style="font-size:12px;color:#666666;margin-top:2px;">${escapeHtml(variant)}</div>` : ''}
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #e5e5e5;font-size:14px;color:#555555;text-align:center;">
            x${item.quantity}
          </td>
          <td style="padding:10px 0;border-bottom:1px solid #e5e5e5;font-size:14px;color:#121212;text-align:right;white-space:nowrap;">
            ${escapeHtml(lineTotal)}
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderItemsText(order: OrderDTO, symbol: string): string {
  return order.items
    .map((item) => {
      const variant = [item.size, item.color].filter(Boolean).join(' / ');
      const label = variant ? `${item.name} (${variant})` : item.name;
      return `- ${label} x${item.quantity} — ${formatMoney(item.price * item.quantity, symbol)}`;
    })
    .join('\n');
}

function wrapEmailLayout(brand: EmailBrandContext, title: string, bodyHtml: string): string {
  const headerBrand = brand.brandLogoUrl
    ? `<img src="${escapeHtml(brand.brandLogoUrl)}" alt="${escapeHtml(brand.brandName)}" style="max-height:36px;max-width:180px;object-fit:contain;" />`
    : `<span style="font-size:16px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#121212;">${escapeHtml(brand.brandName)}</span>`;

  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background-color:#f6f6f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#121212;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e5e5e5;">
            <tr>
              <td style="padding:24px 28px;border-bottom:1px solid #e5e5e5;">
                ${headerBrand}
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.3;color:#121212;">${escapeHtml(title)}</h1>
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px;border-top:1px solid #e5e5e5;background-color:#fafafa;font-size:12px;color:#666666;">
                Questions? Contact us at <a href="mailto:${escapeHtml(brand.supportEmail)}" style="color:#121212;">${escapeHtml(brand.supportEmail)}</a>.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildMerchantNewOrderEmail(
  order: OrderDTO,
  brand: EmailBrandContext
): RenderedEmail {
  const totalStr = formatMoney(order.total, brand.currencySymbol);
  const address = formatAddress(order);
  const fulfillmentLabel = formatFulfillmentLabel(order);
  const paymentLabel = formatPaymentLabel(order);
  const subject = `[New Order ${order.orderNumber}] ${order.customer.fullName} — ${totalStr}`;

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#444444;">
      A new direct order has been placed on <strong>${escapeHtml(brand.brandName)}</strong>.
    </p>
    <div style="background:#fafafa;border:1px solid #e5e5e5;padding:14px 16px;margin-bottom:20px;font-size:13px;line-height:1.6;">
      <div><strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}</div>
      <div><strong>Fulfillment:</strong> ${escapeHtml(fulfillmentLabel)}</div>
      ${paymentLabel ? `<div><strong>Preferred Payment:</strong> ${escapeHtml(paymentLabel)}</div>` : ''}
      <div><strong>Customer:</strong> ${escapeHtml(order.customer.fullName)}</div>
      <div><strong>Mobile:</strong> ${escapeHtml(order.customer.mobile)}</div>
      ${order.customer.email ? `<div><strong>Email:</strong> ${escapeHtml(order.customer.email)}</div>` : ''}
      ${
        order.fulfillmentMethod === 'PICKUP'
          ? `${order.pickupSchedule ? `<div><strong>Preferred Pickup Schedule:</strong> ${escapeHtml(order.pickupSchedule)}</div>` : ''}`
          : `<div><strong>Delivery Address:</strong> ${escapeHtml(address)}</div>`
      }
      ${order.notes ? `<div><strong>Order Notes:</strong> ${escapeHtml(order.notes)}</div>` : ''}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      ${renderItemsHtml(order, brand.currencySymbol)}
      <tr>
        <td colspan="2" style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;">Total</td>
        <td style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;text-align:right;">${escapeHtml(totalStr)}</td>
      </tr>
    </table>
    <p style="margin:20px 0 0 0;font-size:13px;color:#555555;">
      Open your <strong>/admin</strong> dashboard to confirm or update this order.
    </p>
  `;

  const text = [
    `New Order ${order.orderNumber} on ${brand.brandName}`,
    '',
    `Fulfillment: ${fulfillmentLabel}`,
    paymentLabel ? `Preferred Payment: ${paymentLabel}` : '',
    `Customer: ${order.customer.fullName}`,
    `Mobile: ${order.customer.mobile}`,
    order.customer.email ? `Email: ${order.customer.email}` : '',
    order.fulfillmentMethod === 'PICKUP'
      ? order.pickupSchedule
        ? `Preferred Pickup Schedule: ${order.pickupSchedule}`
        : ''
      : `Delivery Address: ${address}`,
    order.notes ? `Notes: ${order.notes}` : '',
    '',
    'Items:',
    renderItemsText(order, brand.currencySymbol),
    '',
    `Total: ${totalStr}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    subject,
    html: wrapEmailLayout(brand, `New Order ${order.orderNumber}`, bodyHtml),
    text,
  };
}

export function buildCustomerOrderReceivedEmail(
  order: OrderDTO,
  brand: EmailBrandContext
): RenderedEmail {
  const totalStr = formatMoney(order.total, brand.currencySymbol);
  const address = formatAddress(order);
  const fulfillmentLabel = formatFulfillmentLabel(order);
  const paymentLabel = formatPaymentLabel(order);
  const isPickup = order.fulfillmentMethod === 'PICKUP';
  const subject = `Order Received (${order.orderNumber}) — ${brand.brandName}`;

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#444444;">
      Hi ${escapeHtml(order.customer.fullName)}, thank you for ordering from <strong>${escapeHtml(brand.brandName)}</strong>!
      We have received your order <strong>${escapeHtml(order.orderNumber)}</strong> and will reach out shortly to confirm your order${isPickup ? ' and pickup details' : ' and delivery details'}.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:20px;">
      ${renderItemsHtml(order, brand.currencySymbol)}
      <tr>
        <td colspan="2" style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;">Total</td>
        <td style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;text-align:right;">${escapeHtml(totalStr)}</td>
      </tr>
    </table>
    <div style="background:#fafafa;border:1px solid #e5e5e5;padding:14px 16px;font-size:13px;line-height:1.6;">
      <div><strong>Fulfillment:</strong> ${escapeHtml(fulfillmentLabel)}</div>
      ${paymentLabel ? `<div><strong>Preferred Payment:</strong> ${escapeHtml(paymentLabel)}</div>` : ''}
      ${
        isPickup
          ? `${brand.businessAddress ? `<div><strong>Pickup Location:</strong> ${escapeHtml(brand.businessAddress)}</div>` : ''}${order.pickupSchedule ? `<div><strong>Preferred Pickup Schedule:</strong> ${escapeHtml(order.pickupSchedule)}</div>` : ''}`
          : `<div><strong>Delivery Address:</strong> ${escapeHtml(address)}</div>`
      }
      <div><strong>Contact Mobile:</strong> ${escapeHtml(order.customer.mobile)}</div>
      ${order.notes ? `<div><strong>Notes:</strong> ${escapeHtml(order.notes)}</div>` : ''}
    </div>
  `;

  const text = [
    `Hi ${order.customer.fullName},`,
    '',
    `Thank you for ordering from ${brand.brandName}!`,
    `We received your order ${order.orderNumber} and will reach out shortly to confirm your order.`,
    '',
    'Items:',
    renderItemsText(order, brand.currencySymbol),
    '',
    `Total: ${totalStr}`,
    `Fulfillment: ${fulfillmentLabel}`,
    paymentLabel ? `Preferred Payment: ${paymentLabel}` : '',
    isPickup
      ? [
          brand.businessAddress ? `Pickup Location: ${brand.businessAddress}` : '',
          order.pickupSchedule ? `Preferred Pickup Schedule: ${order.pickupSchedule}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : `Delivery Address: ${address}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    subject,
    html: wrapEmailLayout(brand, `Order Received — ${order.orderNumber}`, bodyHtml),
    text,
  };
}

export function buildCustomerPhysicalReceiptEmail(
  order: OrderDTO,
  brand: EmailBrandContext
): RenderedEmail {
  const totalStr = formatMoney(order.total, brand.currencySymbol);
  const paymentLabel = order.paymentMethod ? PAYMENT_METHOD_LABELS[order.paymentMethod] : null;
  const subject = `Purchase Receipt (${order.orderNumber}) — ${brand.brandName}`;

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#444444;">
      Hi ${escapeHtml(order.customer.fullName)}, thank you for shopping in-store with <strong>${escapeHtml(brand.brandName)}</strong>!
      Here is your receipt for order <strong>${escapeHtml(order.orderNumber)}</strong>.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:20px;">
      ${renderItemsHtml(order, brand.currencySymbol)}
      <tr>
        <td colspan="2" style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;">Total</td>
        <td style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;text-align:right;">${escapeHtml(totalStr)}</td>
      </tr>
    </table>
    <div style="background:#fafafa;border:1px solid #e5e5e5;padding:14px 16px;font-size:13px;line-height:1.6;">
      <div><strong>Channel:</strong> In-Store / Physical Purchase</div>
      ${paymentLabel ? `<div><strong>Payment Method:</strong> ${escapeHtml(paymentLabel)}</div>` : ''}
      ${order.customer.mobile ? `<div><strong>Contact Mobile:</strong> ${escapeHtml(order.customer.mobile)}</div>` : ''}
      ${order.notes ? `<div><strong>Notes:</strong> ${escapeHtml(order.notes)}</div>` : ''}
    </div>
  `;

  const text = [
    `Hi ${order.customer.fullName},`,
    '',
    `Thank you for shopping in-store with ${brand.brandName}!`,
    `Receipt for Order ${order.orderNumber}`,
    '',
    'Items:',
    renderItemsText(order, brand.currencySymbol),
    '',
    `Total: ${totalStr}`,
    paymentLabel ? `Payment Method: ${paymentLabel}` : '',
    order.notes ? `Notes: ${order.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    subject,
    html: wrapEmailLayout(brand, `Purchase Receipt — ${order.orderNumber}`, bodyHtml),
    text,
  };
}

const STATUS_COPY: Partial<
  Record<OrderStatus, { heading: string; subjectPrefix: string; message: string }>
> = {
  CONFIRMED: {
    heading: 'Your Order Is Confirmed',
    subjectPrefix: 'Order Confirmed',
    message:
      'Great news! Your order has been confirmed and your items are now being prepared for dispatch.',
  },
  SHIPPED: {
    heading: 'Your Order Has Shipped',
    subjectPrefix: 'Order Shipped',
    message: 'Your order is on the way! Keep your mobile line open for courier updates.',
  },
  READY_FOR_PICKUP: {
    heading: 'Your Order Is Ready for Pickup',
    subjectPrefix: 'Ready for Pickup',
    message:
      'Your order is packed and ready for store pickup! Please bring your Order Number when claiming your items.',
  },
  DELIVERED: {
    heading: 'Your Order Has Been Delivered',
    subjectPrefix: 'Order Delivered',
    message:
      'Your order has been delivered! Thank you for shopping with us. If there are any issues with your items, simply reply to this email.',
  },
  COMPLETED: {
    heading: 'Your Order Is Complete',
    subjectPrefix: 'Order Completed',
    message:
      'Thank you for picking up your order and shopping with us! If there are any issues with your items, simply reply to this email.',
  },
  CANCELLED: {
    heading: 'Your Order Was Cancelled',
    subjectPrefix: 'Order Cancelled',
    message:
      'Your order has been cancelled. If you believe this was a mistake or would like to re-order, please reply to this email.',
  },
};

export function buildCustomerOrderStatusEmail(
  order: OrderDTO,
  status: OrderStatus,
  brand: EmailBrandContext,
  note?: string
): RenderedEmail | null {
  const copy = STATUS_COPY[status];
  if (!copy) return null;

  const totalStr = formatMoney(order.total, brand.currencySymbol);
  const subject = `${copy.subjectPrefix} (${order.orderNumber}) — ${brand.brandName}`;

  const bodyHtml = `
    <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#444444;">
      Hi ${escapeHtml(order.customer.fullName)},
    </p>
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#444444;">
      ${escapeHtml(copy.message)}
    </p>
    ${
      status === 'READY_FOR_PICKUP' && brand.businessAddress
        ? `<div style="background:#fafafa;border:1px solid #e5e5e5;padding:12px 14px;margin-bottom:18px;font-size:13px;line-height:1.6;color:#121212;">
            <strong>Pickup Location:</strong> ${escapeHtml(brand.businessAddress)}
          </div>`
        : ''
    }
    ${
      note?.trim()
        ? `<div style="background:#fafafa;border-left:3px solid #121212;padding:12px 14px;margin-bottom:18px;font-size:13px;line-height:1.6;color:#121212;">
            <strong>Update Note:</strong> ${escapeHtml(note.trim())}
          </div>`
        : ''
    }
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      ${renderItemsHtml(order, brand.currencySymbol)}
      <tr>
        <td colspan="2" style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;">Total</td>
        <td style="padding:14px 0 0 0;font-size:15px;font-weight:700;color:#121212;text-align:right;">${escapeHtml(totalStr)}</td>
      </tr>
    </table>
  `;

  const text = [
    `Hi ${order.customer.fullName},`,
    '',
    copy.message,
    status === 'READY_FOR_PICKUP' && brand.businessAddress
      ? `Pickup Location: ${brand.businessAddress}`
      : '',
    note?.trim() ? `Update Note: ${note.trim()}` : '',
    '',
    `Order Number: ${order.orderNumber}`,
    'Items:',
    renderItemsText(order, brand.currencySymbol),
    '',
    `Total: ${totalStr}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    subject,
    html: wrapEmailLayout(brand, `${copy.heading} (${order.orderNumber})`, bodyHtml),
    text,
  };
}
