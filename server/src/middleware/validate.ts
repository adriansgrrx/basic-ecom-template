import type { NextFunction, Request, Response } from 'express';
import { z, type ZodSchema } from 'zod';
import { sendError } from '../utils/apiResponse';

export const PH_MOBILE_REGEX = /^(09|\+639)\d{9}$/;

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const msg = firstIssue
        ? `${firstIssue.path.join('.') || 'body'}: ${firstIssue.message}`
        : 'Validation failed';
      sendError(res, msg, 400);
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export const createOrderSchema = z
  .object({
    fulfillmentMethod: z.enum(['DELIVERY', 'PICKUP']).default('DELIVERY'),
    paymentMethod: z.enum(['CASH', 'GCASH', 'MAYA', 'BANK_TRANSFER'], {
      required_error: 'Please select a preferred payment method',
    }),
    customer: z.object({
      fullName: z.string().trim().min(2, 'Full name is required'),
      mobile: z
        .string()
        .trim()
        .regex(
          PH_MOBILE_REGEX,
          'Enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)'
        ),
      email: z.string().trim().email('Enter a valid email address'),
    }),
    shippingAddress: z
      .object({
        street: z.string().trim().optional(),
        barangay: z.string().trim().optional(),
        city: z.string().trim().optional(),
        province: z.string().trim().optional(),
        landmarks: z.string().trim().optional(),
      })
      .optional(),
    pickupSchedule: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(500).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().trim().min(1),
          variantSku: z.string().trim().optional(),
          quantity: z.number().int().min(1, 'Quantity must be at least 1'),
        })
      )
      .min(1, 'Order must contain at least one item'),
  })
  .superRefine((data, ctx) => {
    if (data.fulfillmentMethod === 'DELIVERY') {
      const addr = data.shippingAddress;
      if (!addr || !addr.street || addr.street.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['shippingAddress', 'street'],
          message: 'Street / House No. is required for delivery',
        });
      }
      if (!addr || !addr.barangay || addr.barangay.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['shippingAddress', 'barangay'],
          message: 'Barangay is required for delivery',
        });
      }
      if (!addr || !addr.city || addr.city.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['shippingAddress', 'city'],
          message: 'City / Municipality is required for delivery',
        });
      }
      if (!addr || !addr.province || addr.province.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['shippingAddress', 'province'],
          message: 'Province / Region is required for delivery',
        });
      }
    } else if (data.fulfillmentMethod === 'PICKUP') {
      if (!data.pickupSchedule || data.pickupSchedule.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['pickupSchedule'],
          message: 'Preferred pickup date is required for store pickup',
        });
      }
    }
  });

export const createPhysicalOrderSchema = z.object({
  customer: z.object({
    fullName: z.string().trim().min(2, 'Customer name is required'),
    mobile: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => !val || PH_MOBILE_REGEX.test(val),
        'Enter a valid Philippine mobile number (09XXXXXXXXX or +639XXXXXXXXX)'
      ),
    email: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => !val || z.string().email().safeParse(val).success,
        'Enter a valid email address'
      ),
  }),
  paymentMethod: z.enum(['CASH', 'GCASH', 'MAYA', 'CARD', 'BANK_TRANSFER']).optional(),
  notes: z.string().trim().max(500).optional(),
  sendCustomerEmail: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        variantSku: z.string().trim().optional(),
        size: z.string().trim().optional(),
        color: z.string().trim().optional(),
        quantity: z.number().int().min(1, 'Quantity must be at least 1'),
      })
    )
    .min(1, 'Order must contain at least one item'),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    'NEW_ORDER',
    'CONFIRMED',
    'PREPARING',
    'SHIPPED',
    'READY_FOR_PICKUP',
    'DELIVERED',
    'COMPLETED',
    'CANCELLED',
  ]),
  note: z.string().trim().max(300).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const productUpsertSchema = z.object({
  slug: z.string().trim().min(2).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  name: z.string().trim().min(2),
  description: z.string().trim().min(2),
  price: z.number().min(0),
  category: z.string().trim().min(1),
  collectionSlug: z.string().trim().min(1),
  collectionName: z.string().trim().min(1),
  images: z.array(z.string().trim().min(1)).default([]),
  colors: z.array(z.string().trim()).default([]),
  sizes: z.array(z.string().trim()).default([]),
  hasVariants: z.boolean().default(false),
  variants: z
    .array(
      z.object({
        sku: z.string().trim().min(1),
        size: z.string().trim().min(1),
        color: z.string().trim().min(1),
        stockCount: z.number().int().min(0),
        reservedCount: z.number().int().min(0).default(0),
      })
    )
    .default([]),
  stockCount: z.number().int().min(0),
  reservedCount: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(5),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  details: z
    .array(
      z.object({
        title: z.string().trim().min(1),
        content: z.array(z.string().trim()),
      })
    )
    .default([]),
});
