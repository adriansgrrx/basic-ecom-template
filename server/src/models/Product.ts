import mongoose, { Schema, type Document } from 'mongoose';
import type { Product as ProductDTO, ProductDetailAccordion, ProductVariant } from '../../../shared/types';

export interface ProductDocument extends Document {
  slug: string;
  name: string;
  description: string;
  price: number;
  category: string;
  collectionSlug: string;
  collectionName: string;
  images: string[];
  colors: string[];
  sizes: string[];
  hasVariants: boolean;
  variants: ProductVariant[];
  stockCount: number;
  reservedCount: number;
  lowStockThreshold: number;
  isFeatured: boolean;
  isActive: boolean;
  details: ProductDetailAccordion[];
  createdAt: Date;
  updatedAt: Date;
  toDTO(): ProductDTO;
}

const ProductVariantSchema = new Schema<ProductVariant>(
  {
    sku: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    color: { type: String, required: true, trim: true },
    stockCount: { type: Number, required: true, min: 0, default: 0 },
    reservedCount: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const ProductDetailAccordionSchema = new Schema<ProductDetailAccordion>(
  {
    title: { type: String, required: true, trim: true },
    content: { type: [String], default: [] },
  },
  { _id: false }
);

const ProductSchema = new Schema<ProductDocument>(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, trim: true },
    collectionSlug: { type: String, required: true, trim: true, lowercase: true },
    collectionName: { type: String, required: true, trim: true },
    images: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    hasVariants: { type: Boolean, default: false },
    variants: { type: [ProductVariantSchema], default: [] },
    stockCount: { type: Number, required: true, min: 0, default: 0 },
    reservedCount: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0, default: 5 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    details: { type: [ProductDetailAccordionSchema], default: [] },
  },
  { timestamps: true }
);

ProductSchema.index({ category: 1, collectionSlug: 1, isActive: 1 });

ProductSchema.methods.toDTO = function (this: ProductDocument): ProductDTO {
  return {
    id: this._id.toString(),
    slug: this.slug,
    name: this.name,
    description: this.description,
    price: this.price,
    category: this.category,
    collectionSlug: this.collectionSlug,
    collectionName: this.collectionName,
    images: this.images,
    colors: this.colors,
    sizes: this.sizes,
    hasVariants: this.hasVariants,
    variants: this.variants.map((v) => ({
      sku: v.sku,
      size: v.size,
      color: v.color,
      stockCount: v.stockCount,
      reservedCount: v.reservedCount,
    })),
    stockCount: this.stockCount,
    reservedCount: this.reservedCount,
    lowStockThreshold: this.lowStockThreshold,
    isFeatured: this.isFeatured,
    isActive: this.isActive,
    details: this.details.map((d) => ({
      title: d.title,
      content: [...d.content],
    })),
    createdAt: this.createdAt?.toISOString(),
    updatedAt: this.updatedAt?.toISOString(),
  };
};

export const ProductModel = mongoose.model<ProductDocument>('Product', ProductSchema);
