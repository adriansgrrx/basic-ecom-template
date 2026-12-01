import mongoose, { Schema, type Document } from 'mongoose';
import type {
  CollectionTile,
  FAQItem,
  NavItem,
  PressQuote,
  SocialLinks,
  StoreContentDTO,
} from '../../../shared/types';

export interface StoreContentDocument extends Document, StoreContentDTO {
  key: string;
  updatedAt: Date;
  toDTO(): StoreContentDTO;
}

const PressQuoteSchema = new Schema<PressQuote>(
  {
    quote: { type: String, required: true },
    source: { type: String, required: true },
    role: { type: String, default: '' },
    rating: { type: Number, min: 1, max: 5, default: 5 },
  },
  { _id: false }
);

const FAQItemSchema = new Schema<FAQItem>(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false }
);

const CollectionTileSchema = new Schema<CollectionTile>(
  {
    slug: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    bannerColor: { type: String, default: '#A99986' },
  },
  { _id: false }
);

const NavChildSchema = new Schema<{ label: string; href: string }>(
  {
    label: { type: String, required: true },
    href: { type: String, required: true },
  },
  { _id: false }
);

const NavItemSchema = new Schema<NavItem>(
  {
    label: { type: String, required: true },
    href: { type: String, required: true },
    children: { type: [NavChildSchema], default: undefined },
  },
  { _id: false }
);

const SocialLinksSchema = new Schema<SocialLinks>(
  {
    messenger: { type: String, default: '' },
    viber: { type: String, default: '' },
    instagram: { type: String, default: '' },
    facebook: { type: String, default: '' },
    tiktok: { type: String, default: '' },
    youtube: { type: String, default: '' },
  },
  { _id: false }
);

const StoreContentSchema = new Schema<StoreContentDocument>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    brandName: { type: String, default: undefined },
    brandTagline: { type: String, default: undefined },
    brandDescription: { type: String, default: undefined },
    brandLogoUrl: { type: String, default: undefined },
    brandLogoDarkUrl: { type: String, default: undefined },
    faviconUrl: { type: String, default: undefined },
    supportEmail: { type: String, default: undefined },
    supportPhone: { type: String, default: undefined },
    businessAddress: { type: String, default: undefined },
    enableStorePickup: { type: Boolean, default: undefined },
    socialLinks: { type: SocialLinksSchema, default: undefined },
    announcementText: { type: String, required: true },
    heroHeadline: { type: String, required: true },
    heroSubheadline: { type: String, required: true },
    heroCtaLabel: { type: String, required: true },
    heroCtaHref: { type: String, required: true },
    heroImage: { type: String, required: true },
    featuredTitle: { type: String, required: true },
    featuredSubtitle: { type: String, required: true },
    storyHeadline: { type: String, required: true },
    storyBody: { type: String, required: true },
    storyCtaLabel: { type: String, required: true },
    storyImages: { type: [String], default: [] },
    videoBannerImage: { type: String, required: true },
    videoBannerAlt: { type: String, required: true },
    pressQuotesTitle: { type: String, default: undefined },
    pressQuotesSubtitle: { type: String, default: undefined },
    pressQuotes: { type: [PressQuoteSchema], default: [] },
    newsletterTitle: { type: String, required: true },
    newsletterSubtitle: { type: String, required: true },
    faqs: { type: [FAQItemSchema], default: [] },
    collections: { type: [CollectionTileSchema], default: undefined },
    navigation: { type: [NavItemSchema], default: undefined },
  },
  { timestamps: true }
);

StoreContentSchema.methods.toDTO = function (this: StoreContentDocument): StoreContentDTO {
  return {
    brandName: this.brandName,
    brandTagline: this.brandTagline,
    brandDescription: this.brandDescription,
    brandLogoUrl: this.brandLogoUrl,
    brandLogoDarkUrl: this.brandLogoDarkUrl,
    faviconUrl: this.faviconUrl,
    supportEmail: this.supportEmail,
    supportPhone: this.supportPhone,
    businessAddress: this.businessAddress,
    enableStorePickup: this.enableStorePickup,
    socialLinks: this.socialLinks
      ? {
          messenger: this.socialLinks.messenger ?? '',
          viber: this.socialLinks.viber ?? '',
          instagram: this.socialLinks.instagram ?? '',
          facebook: this.socialLinks.facebook ?? '',
          tiktok: this.socialLinks.tiktok ?? '',
          youtube: this.socialLinks.youtube ?? '',
        }
      : undefined,
    announcementText: this.announcementText,
    heroHeadline: this.heroHeadline,
    heroSubheadline: this.heroSubheadline,
    heroCtaLabel: this.heroCtaLabel,
    heroCtaHref: this.heroCtaHref,
    heroImage: this.heroImage,
    featuredTitle: this.featuredTitle,
    featuredSubtitle: this.featuredSubtitle,
    storyHeadline: this.storyHeadline,
    storyBody: this.storyBody,
    storyCtaLabel: this.storyCtaLabel,
    storyImages: [...this.storyImages],
    videoBannerImage: this.videoBannerImage,
    videoBannerAlt: this.videoBannerAlt,
    pressQuotesTitle: this.pressQuotesTitle,
    pressQuotesSubtitle: this.pressQuotesSubtitle,
    pressQuotes: this.pressQuotes.map((p) => ({
      quote: p.quote,
      source: p.source,
      ...(p.role ? { role: p.role } : {}),
      ...(typeof p.rating === 'number' ? { rating: p.rating } : {}),
    })),
    newsletterTitle: this.newsletterTitle,
    newsletterSubtitle: this.newsletterSubtitle,
    faqs: this.faqs.map((f) => ({ question: f.question, answer: f.answer })),
    collections: this.collections?.map((c) => ({
      slug: c.slug,
      title: c.title,
      description: c.description,
      image: c.image,
      bannerColor: c.bannerColor,
    })),
    navigation: this.navigation?.map((n) => ({
      label: n.label,
      href: n.href,
      ...(n.children
        ? { children: n.children.map((ch) => ({ label: ch.label, href: ch.href })) }
        : {}),
    })),
  };
};

export const StoreContentModel = mongoose.model<StoreContentDocument>('StoreContent', StoreContentSchema);
