import { Router } from 'express';
import { requireAdminAuth } from '../middleware/auth';
import { productUpsertSchema, validateBody } from '../middleware/validate';
import { ProductModel } from '../models/Product';
import { sendError, sendSuccess } from '../utils/apiResponse';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const {
      category,
      collection,
      color,
      size,
      search,
      featured,
      sort,
      minPrice,
      maxPrice,
    } = req.query;

    const filter: Record<string, unknown> = { isActive: true };

    if (typeof category === 'string' && category.trim()) {
      const categories = category
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (categories.length === 1) {
        filter.category = categories[0];
      } else if (categories.length > 1) {
        filter.category = { $in: categories };
      }
    }

    if (typeof collection === 'string' && collection.trim()) {
      filter.collectionSlug = collection.trim().toLowerCase();
    }

    if (typeof color === 'string' && color.trim()) {
      const colors = color
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (colors.length > 0) {
        filter.colors = { $in: colors };
      }
    }

    if (typeof size === 'string' && size.trim()) {
      const sizes = size
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (sizes.length > 0) {
        filter.sizes = { $in: sizes };
      }
    }

    if (featured === 'true') {
      filter.isFeatured = true;
    }

    if (typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
      ];
    }

    const priceFilter: Record<string, number> = {};
    if (typeof minPrice === 'string' && !Number.isNaN(Number(minPrice))) {
      priceFilter.$gte = Number(minPrice);
    }
    if (typeof maxPrice === 'string' && !Number.isNaN(Number(maxPrice))) {
      priceFilter.$lte = Number(maxPrice);
    }
    if (Object.keys(priceFilter).length > 0) {
      filter.price = priceFilter;
    }

    let sortObj: Record<string, 1 | -1> = { isFeatured: -1, createdAt: -1 };
    if (sort === 'price_asc') sortObj = { price: 1 };
    else if (sort === 'price_desc') sortObj = { price: -1 };
    else if (sort === 'newest') sortObj = { createdAt: -1 };

    const docs = await ProductModel.find(filter).sort(sortObj);
    sendSuccess(
      res,
      docs.map((doc) => doc.toDTO())
    );
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch products', 500);
  }
});

router.get('/:slug', async (req, res) => {
  try {
    const doc = await ProductModel.findOne({ slug: req.params.slug, isActive: true });
    if (!doc) {
      sendError(res, 'Product not found', 404);
      return;
    }
    sendSuccess(res, doc.toDTO());
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to fetch product', 500);
  }
});

router.post('/', requireAdminAuth, validateBody(productUpsertSchema), async (req, res) => {
  try {
    const created = await ProductModel.create(req.body);
    sendSuccess(res, created.toDTO(), 'Product created', 201);
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to create product', 400);
  }
});

router.put('/:id', requireAdminAuth, validateBody(productUpsertSchema), async (req, res) => {
  try {
    const updated = await ProductModel.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!updated) {
      sendError(res, 'Product not found', 404);
      return;
    }
    sendSuccess(res, updated.toDTO(), 'Product updated');
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to update product', 400);
  }
});

router.delete('/:id', requireAdminAuth, async (req, res) => {
  try {
    const productId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const deleted = await ProductModel.findByIdAndDelete(productId);
    if (!deleted) {
      sendError(res, 'Product not found', 404);
      return;
    }
    sendSuccess(res, { id: productId }, 'Product deleted');
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to delete product', 400);
  }
});

export default router;
