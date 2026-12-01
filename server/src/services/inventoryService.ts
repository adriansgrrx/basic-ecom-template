import type { OrderItemDTO, OrderStatus } from '../../../shared/types';
import { ProductModel, type ProductDocument } from '../models/Product';

export interface ReservationItemInput {
  productId: string;
  variantSku?: string;
  quantity: number;
}

export interface PhysicalDeductionItemInput {
  productId: string;
  variantSku?: string;
  size?: string;
  color?: string;
  quantity: number;
}

export interface ReservedLineItem extends OrderItemDTO {
  hasVariants: boolean;
}

export class InventoryError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 409) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function reserveSingleVariantItem(
  productId: string,
  variantSku: string,
  quantity: number
): Promise<ProductDocument> {
  const maxAttempts = 4;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const product = await ProductModel.findOne({ _id: productId, isActive: true });
    if (!product) {
      throw new InventoryError('Product not found or inactive', 404);
    }
    const variant = product.variants.find((v) => v.sku === variantSku);
    if (!variant) {
      throw new InventoryError(`Variant ${variantSku} not found for ${product.name}`, 400);
    }
    const available = variant.stockCount - variant.reservedCount;
    if (available < quantity) {
      throw new InventoryError(
        `Insufficient stock for ${product.name} (${variant.size} / ${variant.color}). Available: ${Math.max(0, available)}`,
        409
      );
    }

    const updated = await ProductModel.findOneAndUpdate(
      {
        _id: product._id,
        isActive: true,
        variants: {
          $elemMatch: {
            sku: variantSku,
            stockCount: variant.stockCount,
            reservedCount: variant.reservedCount,
          },
        },
      },
      {
        $inc: {
          'variants.$.reservedCount': quantity,
          reservedCount: quantity,
        },
      },
      { new: true }
    );

    if (updated) {
      return updated;
    }
  }
  throw new InventoryError('Concurrent stock update detected. Please try again.', 409);
}

async function reserveSingleSimpleItem(
  productId: string,
  quantity: number
): Promise<ProductDocument> {
  const updated = await ProductModel.findOneAndUpdate(
    {
      _id: productId,
      isActive: true,
      hasVariants: false,
      $expr: {
        $gte: [{ $subtract: ['$stockCount', '$reservedCount'] }, quantity],
      },
    },
    {
      $inc: { reservedCount: quantity },
    },
    { new: true }
  );

  if (!updated) {
    const existing = await ProductModel.findById(productId);
    if (!existing || !existing.isActive) {
      throw new InventoryError('Product not found or inactive', 404);
    }
    const available = Math.max(0, existing.stockCount - existing.reservedCount);
    throw new InventoryError(
      `Insufficient stock for ${existing.name}. Available: ${available}`,
      409
    );
  }
  return updated;
}

export async function releaseReservedItems(items: OrderItemDTO[]): Promise<void> {
  for (const item of items) {
    if (item.variantSku) {
      await ProductModel.updateOne(
        { _id: item.productId, 'variants.sku': item.variantSku },
        {
          $inc: {
            'variants.$.reservedCount': -item.quantity,
            reservedCount: -item.quantity,
          },
        }
      );
    } else {
      await ProductModel.updateOne(
        { _id: item.productId },
        { $inc: { reservedCount: -item.quantity } }
      );
    }
  }
}

export async function reserveOrderItems(inputs: ReservationItemInput[]): Promise<OrderItemDTO[]> {
  const reservedItems: OrderItemDTO[] = [];

  try {
    for (const input of inputs) {
      if (input.quantity <= 0 || !Number.isInteger(input.quantity)) {
        throw new InventoryError('Item quantity must be a positive integer', 400);
      }

      const product = await ProductModel.findById(input.productId);
      if (!product || !product.isActive) {
        throw new InventoryError('One or more products are no longer available', 404);
      }

      if (product.hasVariants) {
        if (!input.variantSku) {
          throw new InventoryError(`Please select a size/color variant for ${product.name}`, 400);
        }
        const updated = await reserveSingleVariantItem(
          product._id.toString(),
          input.variantSku,
          input.quantity
        );
        const variant = updated.variants.find((v) => v.sku === input.variantSku);
        reservedItems.push({
          productId: updated._id.toString(),
          variantSku: input.variantSku,
          name: updated.name,
          size: variant?.size,
          color: variant?.color,
          price: updated.price,
          quantity: input.quantity,
          image: updated.images[0] ?? '',
        });
      } else {
        const updated = await reserveSingleSimpleItem(product._id.toString(), input.quantity);
        reservedItems.push({
          productId: updated._id.toString(),
          name: updated.name,
          size: updated.sizes[0],
          color: updated.colors[0],
          price: updated.price,
          quantity: input.quantity,
          image: updated.images[0] ?? '',
        });
      }
    }
    return reservedItems;
  } catch (err) {
    if (reservedItems.length > 0) {
      await releaseReservedItems(reservedItems);
    }
    throw err;
  }
}

async function deductSingleVariantItemImmediately(
  productId: string,
  variantSku: string,
  quantity: number
): Promise<ProductDocument> {
  const maxAttempts = 4;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const product = await ProductModel.findById(productId);
    if (!product) {
      throw new InventoryError('Product not found', 404);
    }
    const variant = product.variants.find((v) => v.sku === variantSku);
    if (!variant) {
      throw new InventoryError(`Variant ${variantSku} not found for ${product.name}`, 400);
    }
    const available = variant.stockCount - variant.reservedCount;
    if (available < quantity) {
      throw new InventoryError(
        `Insufficient stock for ${product.name} (${variant.size} / ${variant.color}). Available: ${Math.max(0, available)}`,
        409
      );
    }

    const updated = await ProductModel.findOneAndUpdate(
      {
        _id: product._id,
        variants: {
          $elemMatch: {
            sku: variantSku,
            stockCount: variant.stockCount,
            reservedCount: variant.reservedCount,
          },
        },
      },
      {
        $inc: {
          'variants.$.stockCount': -quantity,
          stockCount: -quantity,
        },
      },
      { new: true }
    );

    if (updated) {
      return updated;
    }
  }
  throw new InventoryError('Concurrent stock update detected. Please try again.', 409);
}

async function deductSingleSimpleItemImmediately(
  productId: string,
  quantity: number
): Promise<ProductDocument> {
  const updated = await ProductModel.findOneAndUpdate(
    {
      _id: productId,
      hasVariants: false,
      $expr: {
        $gte: [{ $subtract: ['$stockCount', '$reservedCount'] }, quantity],
      },
    },
    {
      $inc: { stockCount: -quantity },
    },
    { new: true }
  );

  if (!updated) {
    const existing = await ProductModel.findById(productId);
    if (!existing) {
      throw new InventoryError('Product not found', 404);
    }
    const available = Math.max(0, existing.stockCount - existing.reservedCount);
    throw new InventoryError(
      `Insufficient stock for ${existing.name}. Available: ${available}`,
      409
    );
  }
  return updated;
}

export async function restockItems(items: OrderItemDTO[]): Promise<void> {
  for (const item of items) {
    if (item.variantSku) {
      await ProductModel.updateOne(
        { _id: item.productId, 'variants.sku': item.variantSku },
        {
          $inc: {
            'variants.$.stockCount': item.quantity,
            stockCount: item.quantity,
          },
        }
      );
    } else {
      await ProductModel.updateOne(
        { _id: item.productId },
        {
          $inc: {
            stockCount: item.quantity,
          },
        }
      );
    }
  }
}

export async function deductOrderItemsImmediately(
  inputs: PhysicalDeductionItemInput[]
): Promise<OrderItemDTO[]> {
  const deductedItems: OrderItemDTO[] = [];

  try {
    for (const input of inputs) {
      if (input.quantity <= 0 || !Number.isInteger(input.quantity)) {
        throw new InventoryError('Item quantity must be a positive integer', 400);
      }

      const product = await ProductModel.findById(input.productId);
      if (!product) {
        throw new InventoryError('One or more selected products were not found', 404);
      }

      if (product.hasVariants) {
        if (!input.variantSku) {
          throw new InventoryError(`Please select a size/color variant for ${product.name}`, 400);
        }
        const updated = await deductSingleVariantItemImmediately(
          product._id.toString(),
          input.variantSku,
          input.quantity
        );
        const variant = updated.variants.find((v) => v.sku === input.variantSku);
        deductedItems.push({
          productId: updated._id.toString(),
          variantSku: input.variantSku,
          name: updated.name,
          size: variant?.size,
          color: variant?.color,
          price: updated.price,
          quantity: input.quantity,
          image: updated.images[0] ?? '',
        });
      } else {
        const updated = await deductSingleSimpleItemImmediately(
          product._id.toString(),
          input.quantity
        );
        deductedItems.push({
          productId: updated._id.toString(),
          name: updated.name,
          size: input.size?.trim() || updated.sizes[0],
          color: input.color?.trim() || updated.colors[0],
          price: updated.price,
          quantity: input.quantity,
          image: updated.images[0] ?? '',
        });
      }
    }
    return deductedItems;
  } catch (err) {
    if (deductedItems.length > 0) {
      await restockItems(deductedItems);
    }
    throw err;
  }
}

export async function applyOrderStatusInventoryTransition(
  items: OrderItemDTO[],
  fromStatus: OrderStatus,
  toStatus: OrderStatus
): Promise<void> {
  if (fromStatus === toStatus) return;

  // Transition: NEW_ORDER -> CONFIRMED (deduct stockCount and release reservedCount atomically)
  if (fromStatus === 'NEW_ORDER' && toStatus === 'CONFIRMED') {
    for (const item of items) {
      if (item.variantSku) {
        await ProductModel.updateOne(
          { _id: item.productId, 'variants.sku': item.variantSku },
          {
            $inc: {
              'variants.$.stockCount': -item.quantity,
              'variants.$.reservedCount': -item.quantity,
              stockCount: -item.quantity,
              reservedCount: -item.quantity,
            },
          }
        );
      } else {
        await ProductModel.updateOne(
          { _id: item.productId },
          {
            $inc: {
              stockCount: -item.quantity,
              reservedCount: -item.quantity,
            },
          }
        );
      }
    }
    return;
  }

  // Transition: NEW_ORDER -> CANCELLED (release reservedCount)
  if (fromStatus === 'NEW_ORDER' && toStatus === 'CANCELLED') {
    await releaseReservedItems(items);
    return;
  }

  // Transition: CONFIRMED / PREPARING / SHIPPED / READY_FOR_PICKUP / COMPLETED -> CANCELLED (restock stockCount)
  if (
    (fromStatus === 'CONFIRMED' ||
      fromStatus === 'PREPARING' ||
      fromStatus === 'SHIPPED' ||
      fromStatus === 'READY_FOR_PICKUP' ||
      fromStatus === 'COMPLETED') &&
    toStatus === 'CANCELLED'
  ) {
    await restockItems(items);
  }
}
