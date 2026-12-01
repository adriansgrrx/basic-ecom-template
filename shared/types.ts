export type StoreTier = 'basic' | 'growth' | 'scale';

export type CheckoutMode = 'social_inquiry' | 'direct_order_form';

export type InventoryStatus = 'available' | 'low_stock' | 'sold_out';

export type OrderChannel = 'ONLINE' | 'PHYSICAL';

export type FulfillmentMethod = 'DELIVERY' | 'PICKUP' | 'IN_STORE';

export type DirectFulfillmentMethod = 'DELIVERY' | 'PICKUP';

export type PaymentMethod = 'CASH' | 'GCASH' | 'MAYA' | 'CARD' | 'BANK_TRANSFER';

export type DirectPaymentMethod = 'CASH' | 'GCASH' | 'MAYA' | 'BANK_TRANSFER';

export type PhysicalPaymentMethod = PaymentMethod;

export type OrderStatus =
  | 'NEW_ORDER'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'READY_FOR_PICKUP'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface ProductVariant {
  sku: string;
  size: string;
  color: string;
  stockCount: number;
  reservedCount: number;
}

export interface ProductDetailAccordion {
  title: string;
  content: string[];
}

export interface Product {
  id: string;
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
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreThemeColors {
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  border: string;
  card: string;
  cardForeground: string;
  radius: string;
  announcementBg: string;
  footerBg: string;
  footerForeground: string;
}

export interface NavItem {
  label: string;
  href: string;
  children?: { label: string; href: string }[];
}

export interface CollectionTile {
  slug: string;
  title: string;
  description: string;
  image: string;
  bannerColor: string;
}

export interface PressQuote {
  quote: string;
  source: string;
  role?: string;
  rating?: number;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface SocialLinks {
  messenger?: string;
  viber?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  youtube?: string;
}

export interface StoreContentDTO {
  brandName?: string;
  brandTagline?: string;
  brandDescription?: string;
  brandLogoUrl?: string;
  brandLogoDarkUrl?: string;
  faviconUrl?: string;
  supportEmail?: string;
  supportPhone?: string;
  businessAddress?: string;
  enableStorePickup?: boolean;
  socialLinks?: SocialLinks;
  announcementText: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  heroImage: string;
  featuredTitle: string;
  featuredSubtitle: string;
  storyHeadline: string;
  storyBody: string;
  storyCtaLabel: string;
  storyImages: string[];
  videoBannerImage: string;
  videoBannerAlt: string;
  pressQuotesTitle?: string;
  pressQuotesSubtitle?: string;
  pressQuotes: PressQuote[];
  newsletterTitle: string;
  newsletterSubtitle: string;
  faqs: FAQItem[];
  collections?: CollectionTile[];
  navigation?: NavItem[];
}

export interface StoreAnalyticsConfig {
  ga4MeasurementId?: string;
  metaPixelId?: string;
  cloudflareBeaconToken?: string;
}

export interface TierPaymentOption {
  id: string;
  label: string;
  inclusions: string[];
  exclusions?: string[];
}

export interface TierAdminHighlights {
  title: string;
  items: string[];
}

export interface TierPlanCard {
  id: StoreTier;
  name: string;
  tagline: string;
  priceMonthly: string;
  priceYearly?: string;
  downPaymentNote?: string;
  billingNoteMonthly: string;
  billingNoteYearly?: string;
  paymentOptions?: TierPaymentOption[];
  inclusions?: string[];
  exclusions?: string[];
  adminHighlights?: TierAdminHighlights;
  ctaLabel: string;
  finePrint?: string;
  inheritsLabel?: string;
  features: string[];
  highlighted?: boolean;
  demoUrl?: string;
}

export interface TierSeoExplainer {
  title: string;
  summary: string;
}

export interface TierFitGuideItem {
  tierId: StoreTier;
  title: string;
  description: string;
}

export interface TierComparisonRow {
  category: string;
  label: string;
  basic: string | boolean;
  growth: string | boolean;
  scale: string | boolean;
}

export interface TierTermNote {
  title: string;
  body: string;
}

export interface TierShowcaseConfig {
  navLabel: string;
  pageHeadline: string;
  pageSubheadline: string;
  annualSavingsBadge?: string;
  inquiryUrl?: string;
  seoExplainer?: TierSeoExplainer;
  plans: TierPlanCard[];
  fitGuide: TierFitGuideItem[];
  comparisonRows: TierComparisonRow[];
  termsNotes: TierTermNote[];
}

export interface StoreConfig {
  tier: StoreTier;
  meta: {
    brandName: string;
    tagline: string;
    description: string;
    currencyCode: string;
    currencySymbol: string;
    locale: string;
    supportEmail: string;
    supportPhone: string;
    businessAddress?: string;
    copyrightOwner: string;
    socialLinks: {
      messenger?: string;
      viber?: string;
      instagram?: string;
      facebook?: string;
      tiktok?: string;
      youtube?: string;
    };
  };
  features: {
    useDatabaseCMS: boolean;
    checkoutMode: CheckoutMode;
    showExactStockCount: boolean;
    enableNewsletter: boolean;
    enableVideoBanner: boolean;
    enablePressQuotes: boolean;
    enableFaqSection: boolean;
    enableCookieBanner?: boolean;
    enableTierShowcase?: boolean;
    enableStorePickup?: boolean;
  };
  analytics?: StoreAnalyticsConfig;
  tierShowcase?: TierShowcaseConfig;
  theme: {
    fontFamily: string;
    colors: StoreThemeColors;
  };
  navigation: NavItem[];
  collections: CollectionTile[];
  sections: StoreContentDTO;
  footer: {
    shopLinks: { label: string; href: string }[];
    aboutLinks: { label: string; href: string }[];
  };
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  variantSku?: string;
  size?: string;
  color?: string;
  quantity: number;
  maxAvailable: number;
}

export interface PhilippineAddress {
  fullName: string;
  mobile: string;
  email?: string;
  street: string;
  barangay: string;
  city: string;
  province: string;
  landmarks?: string;
}

export interface OrderItemDTO {
  productId: string;
  variantSku?: string;
  name: string;
  size?: string;
  color?: string;
  price: number;
  quantity: number;
  image: string;
}

export interface CreateOrderRequest {
  fulfillmentMethod: DirectFulfillmentMethod;
  paymentMethod: DirectPaymentMethod;
  customer: {
    fullName: string;
    mobile: string;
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
  items: {
    productId: string;
    variantSku?: string;
    quantity: number;
  }[];
  'cf-turnstile-response'?: string;
}

export interface CreatePhysicalOrderRequest {
  customer: {
    fullName: string;
    mobile?: string;
    email?: string;
  };
  paymentMethod?: PhysicalPaymentMethod;
  notes?: string;
  sendCustomerEmail?: boolean;
  items: {
    productId: string;
    variantSku?: string;
    size?: string;
    color?: string;
    quantity: number;
  }[];
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  note?: string;
}

export interface OrderDTO {
  id: string;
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
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
}
