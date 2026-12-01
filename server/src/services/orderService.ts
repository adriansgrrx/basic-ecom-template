import type {
  CreateOrderRequest,
  CreatePhysicalOrderRequest,
  FulfillmentMethod,
  OrderDTO,
  OrderStatus,
  PaymentMethod,
} from '../../../shared/types';
import { storeConfig } from '../../../tenant/store.config';
import { OrderModel } from '../models/Order';
import { StoreContentModel } from '../models/StoreContent';
import {
  sendNewOrderNotifications,
  sendOrderStatusNotification,
  sendPhysicalOrderReceiptEmail,
} from './emailService';
import {
  applyOrderStatusInventoryTransition,
  deductOrderItemsImmediately,
  InventoryError,
  reserveOrderItems,
} from './inventoryService';

const DELIVERY_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEW_ORDER: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'SHIPPED', 'CANCELLED'],
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  READY_FOR_PICKUP: [],
  DELIVERED: [],
  COMPLETED: ['CANCELLED'],
  CANCELLED: [],
};

const PICKUP_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEW_ORDER: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'READY_FOR_PICKUP', 'CANCELLED'],
  PREPARING: ['READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['COMPLETED', 'CANCELLED'],
  SHIPPED: [],
  DELIVERED: [],
  COMPLETED: ['CANCELLED'],
  CANCELLED: [],
};

const IN_STORE_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEW_ORDER: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  PREPARING: ['COMPLETED', 'CANCELLED'],
  SHIPPED: [],
  READY_FOR_PICKUP: ['COMPLETED', 'CANCELLED'],
  DELIVERED: [],
  COMPLETED: ['CANCELLED'],
  CANCELLED: [],
};

function getValidTransitions(fulfillmentMethod: FulfillmentMethod): Record<OrderStatus, OrderStatus[]> {
  if (fulfillmentMethod === 'PICKUP') return PICKUP_TRANSITIONS;
  if (fulfillmentMethod === 'IN_STORE') return IN_STORE_TRANSITIONS;
  return DELIVERY_TRANSITIONS;
}

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  GCASH: 'GCash',
  MAYA: 'Maya',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank Transfer',
};

async function generateUniqueOrderNumber(prefix: 'ORD' | 'POS' = 'ORD'): Promise<string> {
  for (let i = 0; i < 10; i += 1) {
    const code = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${prefix}-${code}`;
    const exists = await OrderModel.exists({ orderNumber: candidate });
    if (!exists) return candidate;
  }
  return `${prefix}-${Date.now().toString().slice(-6)}`;
}

export async function createDirectOrder(input: CreateOrderRequest): Promise<OrderDTO> {
  const fulfillmentMethod = input.fulfillmentMethod ?? 'DELIVERY';

  if (fulfillmentMethod === 'PICKUP') {
    const cms = await StoreContentModel.findOne({ key: 'default' }).lean();
    const pickupEnabled = cms?.enableStorePickup ?? storeConfig.features.enableStorePickup ?? true;
    if (!pickupEnabled) {
      throw new InventoryError('Store pickup is currently disabled for this store.', 400);
    }
  }

  const reservedItems = await reserveOrderItems(input.items);

  const total = reservedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderNumber = await generateUniqueOrderNumber('ORD');
  const fulfillmentLabel = fulfillmentMethod === 'PICKUP' ? 'Store Pickup' : 'Delivery';
  const paymentLabel =
    input.paymentMethod === 'CASH'
      ? fulfillmentMethod === 'PICKUP'
        ? 'Cash on Pickup'
        : 'Cash on Delivery'
      : PAYMENT_METHOD_LABELS[input.paymentMethod];

  const order = await OrderModel.create({
    orderNumber,
    orderChannel: 'ONLINE',
    fulfillmentMethod,
    paymentMethod: input.paymentMethod,
    customer: {
      fullName: input.customer.fullName,
      mobile: input.customer.mobile,
      email: input.customer.email || undefined,
    },
    shippingAddress: fulfillmentMethod === 'DELIVERY' ? input.shippingAddress : undefined,
    pickupSchedule:
      fulfillmentMethod === 'PICKUP' ? input.pickupSchedule?.trim() || undefined : undefined,
    notes: input.notes || undefined,
    items: reservedItems,
    total,
    status: 'NEW_ORDER',
    statusHistory: [
      {
        status: 'NEW_ORDER',
        timestamp: new Date(),
        note: `Order submitted (${fulfillmentLabel} · ${paymentLabel})`,
      },
    ],
  });

  const dto = order.toDTO();
  void sendNewOrderNotifications(dto);
  return dto;
}

export async function createPhysicalOrder(input: CreatePhysicalOrderRequest): Promise<OrderDTO> {
  const deductedItems = await deductOrderItemsImmediately(input.items);

  const total = deductedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const orderNumber = await generateUniqueOrderNumber('POS');
  const paymentNote = input.paymentMethod
    ? ` (${PAYMENT_METHOD_LABELS[input.paymentMethod]})`
    : '';

  const order = await OrderModel.create({
    orderNumber,
    orderChannel: 'PHYSICAL',
    fulfillmentMethod: 'IN_STORE',
    paymentMethod: input.paymentMethod || undefined,
    customer: {
      fullName: input.customer.fullName.trim(),
      mobile: input.customer.mobile?.trim() || undefined,
      email: input.customer.email?.trim() || undefined,
    },
    notes: input.notes?.trim() || undefined,
    items: deductedItems,
    total,
    status: 'COMPLETED',
    statusHistory: [
      {
        status: 'COMPLETED',
        timestamp: new Date(),
        note: `Recorded as physical in-store purchase${paymentNote}`,
      },
    ],
  });

  const dto = order.toDTO();
  if (dto.customer.email && input.sendCustomerEmail !== false) {
    void sendPhysicalOrderReceiptEmail(dto);
  }
  return dto;
}

export async function transitionOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  note?: string
): Promise<OrderDTO> {
  const order = await OrderModel.findById(orderId);
  if (!order) {
    throw new InventoryError('Order not found', 404);
  }

  const currentStatus = order.status;
  if (currentStatus === nextStatus) {
    return order.toDTO();
  }

  const resolvedFulfillment: FulfillmentMethod =
    order.fulfillmentMethod ?? (order.orderChannel === 'PHYSICAL' ? 'IN_STORE' : 'DELIVERY');
  const allowed = getValidTransitions(resolvedFulfillment)[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new InventoryError(
      `Invalid status transition from ${currentStatus} to ${nextStatus}`,
      400
    );
  }

  await applyOrderStatusInventoryTransition(order.items, currentStatus, nextStatus);

  order.status = nextStatus;
  order.statusHistory.push({
    status: nextStatus,
    timestamp: new Date(),
    note: note || `Status updated to ${nextStatus}`,
  });

  await order.save();
  const dto = order.toDTO();
  void sendOrderStatusNotification(dto, nextStatus, note);
  return dto;
}
