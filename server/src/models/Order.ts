import mongoose, { Schema, type Document } from 'mongoose';
import type {
  FulfillmentMethod,
  OrderChannel,
  OrderDTO,
  OrderItemDTO,
  OrderStatus,
  OrderStatusHistoryEntry,
  PaymentMethod,
} from '../../../shared/types';

export interface OrderDocument extends Document {
  orderNumber: string;
  orderChannel: OrderChannel;
  fulfillmentMethod: FulfillmentMethod;
  paymentMethod?: PaymentMethod;
  customer: {
    fullName: string;
    mobile?: string;
    email?: string;
  };
  shippingAddress?: {
    street: string;
    barangay: string;
    city: string;
    province: string;
    landmarks?: string;
  };
  pickupSchedule?: string;
  notes?: string;
  items: OrderItemDTO[];
  total: number;
  status: OrderStatus;
  statusHistory: {
    status: OrderStatus;
    timestamp: Date;
    note?: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
  toDTO(): OrderDTO;
}

const OrderItemSchema = new Schema<OrderItemDTO>(
  {
    productId: { type: String, required: true },
    variantSku: { type: String, required: false },
    name: { type: String, required: true },
    size: { type: String, required: false },
    color: { type: String, required: false },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    image: { type: String, required: false, default: '' },
  },
  { _id: false }
);

const ShippingAddressSchema = new Schema(
  {
    street: { type: String, required: true, trim: true },
    barangay: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    province: { type: String, required: true, trim: true },
    landmarks: { type: String, required: false, trim: true },
  },
  { _id: false }
);

const OrderStatusHistorySchema = new Schema(
  {
    status: {
      type: String,
      enum: [
        'NEW_ORDER',
        'CONFIRMED',
        'PREPARING',
        'SHIPPED',
        'READY_FOR_PICKUP',
        'DELIVERED',
        'COMPLETED',
        'CANCELLED',
      ],
      required: true,
    },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, required: false },
  },
  { _id: false }
);

const OrderSchema = new Schema<OrderDocument>(
  {
    orderNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    orderChannel: {
      type: String,
      enum: ['ONLINE', 'PHYSICAL'],
      default: 'ONLINE',
      required: true,
    },
    fulfillmentMethod: {
      type: String,
      enum: ['DELIVERY', 'PICKUP', 'IN_STORE'],
      default: 'DELIVERY',
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'GCASH', 'MAYA', 'CARD', 'BANK_TRANSFER'],
      required: false,
    },
    customer: {
      fullName: { type: String, required: true, trim: true },
      mobile: { type: String, required: false, trim: true },
      email: { type: String, required: false, trim: true },
    },
    shippingAddress: {
      type: ShippingAddressSchema,
      required: false,
    },
    pickupSchedule: { type: String, required: false, trim: true },
    notes: { type: String, required: false, trim: true },
    items: { type: [OrderItemSchema], required: true },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: [
        'NEW_ORDER',
        'CONFIRMED',
        'PREPARING',
        'SHIPPED',
        'READY_FOR_PICKUP',
        'DELIVERED',
        'COMPLETED',
        'CANCELLED',
      ],
      default: 'NEW_ORDER',
    },
    statusHistory: { type: [OrderStatusHistorySchema], default: [] },
  },
  { timestamps: true }
);

OrderSchema.index({ orderNumber: 1, 'customer.mobile': 1 });

OrderSchema.methods.toDTO = function (this: OrderDocument): OrderDTO {
  const history: OrderStatusHistoryEntry[] = this.statusHistory.map((h) => ({
    status: h.status,
    timestamp: h.timestamp instanceof Date ? h.timestamp.toISOString() : String(h.timestamp),
    note: h.note,
  }));

  const resolvedChannel = this.orderChannel ?? 'ONLINE';
  const resolvedFulfillment: FulfillmentMethod =
    this.fulfillmentMethod ?? (resolvedChannel === 'PHYSICAL' ? 'IN_STORE' : 'DELIVERY');

  return {
    id: this._id.toString(),
    orderNumber: this.orderNumber,
    orderChannel: resolvedChannel,
    fulfillmentMethod: resolvedFulfillment,
    paymentMethod: this.paymentMethod,
    customer: {
      fullName: this.customer.fullName,
      mobile: this.customer.mobile,
      email: this.customer.email,
    },
    shippingAddress: this.shippingAddress
      ? {
          street: this.shippingAddress.street,
          barangay: this.shippingAddress.barangay,
          city: this.shippingAddress.city,
          province: this.shippingAddress.province,
          landmarks: this.shippingAddress.landmarks,
        }
      : undefined,
    pickupSchedule: this.pickupSchedule,
    notes: this.notes,
    items: this.items.map((item) => ({
      productId: item.productId,
      variantSku: item.variantSku,
      name: item.name,
      size: item.size,
      color: item.color,
      price: item.price,
      quantity: item.quantity,
      image: item.image,
    })),
    total: this.total,
    status: this.status,
    statusHistory: history,
    createdAt: this.createdAt.toISOString(),
    updatedAt: this.updatedAt.toISOString(),
  };
};

export const OrderModel = mongoose.model<OrderDocument>('Order', OrderSchema);
