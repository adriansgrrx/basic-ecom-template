import type { Product } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { Link } from 'react-router-dom';
import { InventoryBadge } from '@/components/commerce/InventoryBadge';
import { formatPrice, getInventoryStatus } from '@/lib/format';
import { cn } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  align?: 'center' | 'split';
}

export function ProductCard({ product }: ProductCardProps) {
  const { status } = getInventoryStatus(product);
  const isSoldOut = storeConfig.features.useDatabaseCMS && status === 'sold_out';

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col focus:outline-none"
    >
      <div className="relative aspect-[4/5] w-full bg-secondary overflow-hidden mb-3">
        {product.images[0] ? (
          <img
            src={product.images[0]}
            alt={product.name}
            loading="lazy"
            className={cn(
              'w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]',
              isSoldOut && 'opacity-70 grayscale-[35%]'
            )}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground uppercase tracking-wider">
            No Image
          </div>
        )}
        <div className="absolute top-2.5 left-2.5">
          <InventoryBadge product={product} />
        </div>
      </div>

      <div className="space-y-1 text-left">
        <h3 className="text-sm font-normal text-foreground leading-snug line-clamp-2 group-hover:underline underline-offset-4">
          {product.name}
        </h3>
        <p className="text-base font-semibold text-foreground">
          {formatPrice(product.price)}
        </p>
      </div>
    </Link>
  );
}
