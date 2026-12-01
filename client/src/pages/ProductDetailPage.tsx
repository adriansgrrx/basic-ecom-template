import type { Product } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { Minus, Plus, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { fetchProductBySlug, fetchProducts } from '@/adapters/catalogAdapter';
import { executeAddToBagOrInquiry } from '@/adapters/checkoutAdapter';
import { InventoryBadge } from '@/components/commerce/InventoryBadge';
import { ProductCard } from '@/components/commerce/ProductCard';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { trackAddToCart } from '@/lib/analytics';
import { formatPrice, getInventoryStatus } from '@/lib/format';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const { content } = useStoreContentStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setQuantity(1);

    Promise.all([fetchProductBySlug(slug), fetchProducts({ featured: true })])
      .then(([item, all]) => {
        if (!active) return;
        setProduct(item);
        if (item) {
          setSelectedSize(item.sizes[0] ?? '');
          setSelectedColor(item.colors[0] ?? '');
          setRelated(all.filter((p) => p.slug !== item.slug).slice(0, 4));
        }
      })
      .catch(() => {
        if (active) setProduct(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const activeVariant = useMemo(() => {
    if (!product || !product.hasVariants || product.variants.length === 0) {
      return undefined;
    }
    return (
      product.variants.find(
        (v) =>
          (!selectedSize || v.size === selectedSize) &&
          (!selectedColor || v.color === selectedColor)
      ) ?? product.variants[0]
    );
  }, [product, selectedSize, selectedColor]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <Skeleton className="lg:col-span-7 aspect-[4/5] w-full rounded-none" />
        <div className="lg:col-span-5 space-y-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-6 w-1/4" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="text-2xl font-bold">Product Not Found</h1>
        <p className="text-sm text-muted-foreground">This item is no longer available.</p>
        <Button asChild className="min-h-[44px] rounded-sm text-xs uppercase tracking-wider">
          <Link to="/products">Back to All Products</Link>
        </Button>
      </div>
    );
  }

  const usesLiveInventory = storeConfig.features.useDatabaseCMS;
  const inventory = getInventoryStatus(product, activeVariant?.sku);
  const isSoldOut = usesLiveInventory && inventory.status === 'sold_out';
  const maxQty = usesLiveInventory ? Math.max(1, inventory.available) : 99;

  const handlePrimaryAction = () => {
    if (isSoldOut) return;
    const outcome = executeAddToBagOrInquiry({
      product,
      variant: activeVariant,
      quantity,
    });
    if (outcome === 'added_to_bag') {
      trackAddToCart({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity,
      });
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Product link copied');
    } catch {
      toast.info('Copy the link from your address bar.');
    }
  };

  const social = content.socialLinks ?? storeConfig.meta.socialLinks;
  const socialInquiryLabel = social.messenger?.trim()
    ? 'Inquire via Messenger'
    : social.viber?.trim()
      ? 'Inquire via Viber'
      : 'Inquire to Order';

  const ctaLabel = isSoldOut
    ? 'Sold Out'
    : storeConfig.features.checkoutMode === 'social_inquiry'
      ? socialInquiryLabel
      : 'Add to Bag';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 pt-8 pb-28 lg:pb-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-16">
        <section className="lg:col-span-7 space-y-4">
          <div className="w-full bg-secondary overflow-hidden aspect-[4/5] flex items-center justify-center">
            {product.images[0] ? (
              <img
                src={product.images[0]}
                alt={product.name}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <span className="text-xs text-muted-foreground uppercase">No Image</span>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-2 gap-4">
              {product.images.slice(1).map((img, idx) => (
                <div key={idx} className="bg-secondary overflow-hidden aspect-square">
                  <img
                    src={img}
                    alt={`${product.name} view ${idx + 2}`}
                    loading="lazy"
                    className="w-full h-full object-cover object-center hover:scale-105 transition duration-500"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 lg:sticky lg:top-24 h-fit space-y-6 pt-2">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              {product.collectionName}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
              {product.name}
            </h1>
            <div className="flex items-center gap-3 pt-1">
              <span className="text-lg font-medium text-foreground">
                {formatPrice(product.price)}
              </span>
              <InventoryBadge product={product} variantSku={activeVariant?.sku} showAvailable />
            </div>
          </div>

          {product.sizes.length > 0 && (
            <div className="space-y-2.5">
              <label className="text-xs font-semibold tracking-wide text-foreground block">
                Select Size
              </label>
              <ToggleGroup
                type="single"
                value={selectedSize}
                onValueChange={(val) => {
                  if (val) setSelectedSize(val);
                }}
                className="grid grid-cols-4 gap-2.5 justify-start"
              >
                {product.sizes.map((size) => (
                  <ToggleGroupItem
                    key={size}
                    value={size}
                    variant="outline"
                    className="min-h-[44px] rounded-none text-xs font-medium data-[state=on]:border-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    {size}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}

          {product.colors.length > 0 && (
            <div className="space-y-2.5">
              <label className="text-xs font-semibold tracking-wide text-foreground block">
                Select Color
              </label>
              <ToggleGroup
                type="single"
                value={selectedColor}
                onValueChange={(val) => {
                  if (val) setSelectedColor(val);
                }}
                className="grid grid-cols-3 gap-2.5 justify-start"
              >
                {product.colors.map((color) => (
                  <ToggleGroupItem
                    key={color}
                    value={color}
                    variant="outline"
                    className="min-h-[44px] rounded-none text-xs font-medium data-[state=on]:border-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                  >
                    {color}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}

          <div className="space-y-2.5">
            <label className="text-xs font-semibold tracking-wide text-foreground block">
              Quantity
            </label>
            <div className="inline-flex items-center border border-border bg-background">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="min-h-[44px] w-11 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center text-xs font-semibold text-foreground">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= maxQty || isSoldOut}
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                className="min-h-[44px] w-11 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <Button
            type="button"
            disabled={isSoldOut}
            onClick={handlePrimaryAction}
            className="w-full min-h-[48px] rounded-none text-xs font-semibold tracking-wider uppercase"
          >
            {ctaLabel}
          </Button>

          <p className="text-xs text-muted-foreground leading-relaxed">
            {product.description}
          </p>

          <Tabs defaultValue="details" className="w-full pt-2">
            <TabsList className="grid w-full grid-cols-2 rounded-none h-11">
              <TabsTrigger value="details" className="rounded-none text-xs">
                Specifications
              </TabsTrigger>
              <TabsTrigger value="shipping" className="rounded-none text-xs">
                Shipping & Exchange
              </TabsTrigger>
            </TabsList>
            <TabsContent value="details" className="pt-2">
              {product.details.length > 0 ? (
                <Accordion type="multiple" className="w-full">
                  {product.details.map((section, idx) => (
                    <AccordionItem key={idx} value={`detail-${idx}`}>
                      <AccordionTrigger className="text-xs font-bold tracking-wider uppercase py-3.5">
                        {section.title}
                      </AccordionTrigger>
                      <AccordionContent className="text-xs text-muted-foreground space-y-1.5">
                        {section.content.map((line, i) => (
                          <p key={i}>• {line}</p>
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              ) : (
                <p className="text-xs text-muted-foreground py-3">
                  No additional specifications listed.
                </p>
              )}
            </TabsContent>
            <TabsContent value="shipping" className="pt-4 space-y-2 text-xs text-muted-foreground leading-relaxed">
              <p>
                Nationwide Philippines delivery across Metro Manila (1–3 days), Luzon (3–5 days),
                and Visayas & Mindanao (4–7 days).
              </p>
              <p>
                7-day unworn size exchanges subject to stock availability.
              </p>
            </TabsContent>
          </Tabs>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-2 text-xs font-semibold text-foreground hover:opacity-70 transition-opacity min-h-[44px]"
          >
            <Share2 className="w-4 h-4" />
            <span>Share Product</span>
          </button>
        </section>
      </div>

      <Separator className="my-16" />

      {related.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold tracking-tight text-foreground mb-8">
            You May Also Like
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} align="center" />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky CTA Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur-sm border-t border-border p-3 flex items-center justify-between gap-4 lg:hidden">
        <div>
          <p className="text-xs font-semibold text-foreground truncate max-w-[160px]">
            {product.name}
          </p>
          <p className="text-xs text-muted-foreground">{formatPrice(product.price)}</p>
        </div>
        <Button
          type="button"
          disabled={isSoldOut}
          onClick={handlePrimaryAction}
          className="min-h-[44px] px-6 rounded-none text-xs font-semibold uppercase tracking-wider"
        >
          {ctaLabel}
        </Button>
      </div>
    </div>
  );
}
