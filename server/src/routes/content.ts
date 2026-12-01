import { Router } from 'express';
import { z } from 'zod';
import { storeConfig } from '../../../tenant/store.config';
import { requireAdminAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { StoreContentModel } from '../models/StoreContent';
import { sendError, sendSuccess } from '../utils/apiResponse';

const router = Router();

const storeContentUpdateSchema = z.object({
  brandName: z.string().trim().optional(),
  brandTagline: z.string().trim().optional(),
  brandDescription: z.string().trim().optional(),
  brandLogoUrl: z.string().trim().optional(),
  brandLogoDarkUrl: z.string().trim().optional(),
  faviconUrl: z.string().trim().optional(),
  supportEmail: z.string().trim().optional(),
  supportPhone: z.string().trim().optional(),
  businessAddress: z.string().trim().optional(),
  enableStorePickup: z.boolean().optional(),
  socialLinks: z
    .object({
      messenger: z.string().trim().optional(),
      viber: z.string().trim().optional(),
      instagram: z.string().trim().optional(),
      facebook: z.string().trim().optional(),
      tiktok: z.string().trim().optional(),
      youtube: z.string().trim().optional(),
    })
    .optional(),
  announcementText: z.string().trim().min(1),
  heroHeadline: z.string().trim().min(1),
  heroSubheadline: z.string().trim().min(1),
  heroCtaLabel: z.string().trim().min(1),
  heroCtaHref: z.string().trim().min(1),
  heroImage: z.string().trim().min(1),
  featuredTitle: z.string().trim().min(1),
  featuredSubtitle: z.string().trim().min(1),
  storyHeadline: z.string().trim().min(1),
  storyBody: z.string().trim().min(1),
  storyCtaLabel: z.string().trim().min(1),
  storyImages: z.array(z.string().trim().min(1)).default([]),
  videoBannerImage: z.string().trim().min(1),
  videoBannerAlt: z.string().trim().min(1),
  pressQuotesTitle: z.string().trim().optional(),
  pressQuotesSubtitle: z.string().trim().optional(),
  pressQuotes: z
    .array(
      z.object({
        quote: z.string().trim().min(1),
        source: z.string().trim().min(1),
        role: z.string().trim().optional(),
        rating: z.coerce.number().int().min(1).max(5).optional(),
      })
    )
    .default([]),
  newsletterTitle: z.string().trim().min(1),
  newsletterSubtitle: z.string().trim().min(1),
  faqs: z
    .array(z.object({ question: z.string().trim().min(1), answer: z.string().trim().min(1) }))
    .default([]),
  collections: z
    .array(
      z.object({
        slug: z
          .string()
          .trim()
          .min(2)
          .regex(/^[a-z0-9-]+$/, 'Collection slug must be lowercase alphanumeric with hyphens'),
        title: z.string().trim().min(1),
        description: z.string().trim().default(''),
        image: z.string().trim().default(''),
        bannerColor: z.string().trim().default('#A99986'),
      })
    )
    .optional(),
  navigation: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        href: z.string().trim().min(1),
        children: z
          .array(
            z.object({
              label: z.string().trim().min(1),
              href: z.string().trim().min(1),
            })
          )
          .optional(),
      })
    )
    .optional(),
});

router.get('/', async (_req, res) => {
  try {
    const doc = await StoreContentModel.findOne({ key: 'default' });
    if (!doc) {
      sendSuccess(res, {
        brandName: storeConfig.meta.brandName,
        brandTagline: storeConfig.meta.tagline,
        brandDescription: storeConfig.meta.description,
        brandLogoUrl: '',
        brandLogoDarkUrl: '',
        faviconUrl: '',
        supportEmail: storeConfig.meta.supportEmail,
        supportPhone: storeConfig.meta.supportPhone ?? '',
        businessAddress: storeConfig.meta.businessAddress ?? '',
        enableStorePickup: storeConfig.features.enableStorePickup ?? true,
        socialLinks: storeConfig.meta.socialLinks,
        ...storeConfig.sections,
        collections: storeConfig.collections,
        navigation: storeConfig.navigation,
      });
      return;
    }
    const dto = doc.toDTO();
    sendSuccess(res, {
      ...dto,
      brandName: dto.brandName || storeConfig.meta.brandName,
      brandTagline: dto.brandTagline || storeConfig.meta.tagline,
      brandDescription: dto.brandDescription || storeConfig.meta.description,
      brandLogoUrl: dto.brandLogoUrl ?? '',
      brandLogoDarkUrl: dto.brandLogoDarkUrl ?? '',
      faviconUrl: dto.faviconUrl ?? '',
      supportEmail: dto.supportEmail || storeConfig.meta.supportEmail,
      supportPhone: dto.supportPhone ?? storeConfig.meta.supportPhone ?? '',
      businessAddress: dto.businessAddress ?? storeConfig.meta.businessAddress ?? '',
      enableStorePickup: dto.enableStorePickup ?? storeConfig.features.enableStorePickup ?? true,
      socialLinks: dto.socialLinks ?? storeConfig.meta.socialLinks,
      collections: dto.collections ?? storeConfig.collections,
      navigation: dto.navigation ?? storeConfig.navigation,
    });
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to load store content', 500);
  }
});

router.put('/', requireAdminAuth, validateBody(storeContentUpdateSchema), async (req, res) => {
  try {
    const updated = await StoreContentModel.findOneAndUpdate(
      { key: 'default' },
      { $set: req.body },
      { new: true, upsert: true, runValidators: true }
    );
    sendSuccess(res, updated.toDTO(), 'Storefront content updated');
  } catch (err) {
    sendError(res, err instanceof Error ? err.message : 'Failed to update store content', 400);
  }
});

export default router;
