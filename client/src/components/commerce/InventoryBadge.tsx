import type { Product } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { Badge } from '@/components/ui/badge';
import { getInventoryStatus } from '@/lib/format';
import { cn } from '@/lib/utils';

interface InventoryBadgeProps {
  product: Product;
  variantSku?: string;
  showAvailable?: boolean;
  className?: string;
}

export function InventoryBadge({
  product,
  variantSku,
  showAvailable = false,
  className,
}: InventoryBadgeProps) {
  if (!storeConfig.features.useDatabaseCMS) {
    return null;
  }

  const { status, label } = getInventoryStatus(product, variantSku);

  if (status === 'available' && !showAvailable) {
    return null;
  }

  if (status === 'sold_out') {
    return (
      <Badge
        variant="secondary"
        className={cn(
          'rounded-sm bg-muted text-muted-foreground font-medium tracking-wide uppercase text-xs',
          className
        )}
      >
        {label}
      </Badge>
    );
  }

  if (status === 'low_stock') {
    return (
      <Badge
        variant="outline"
        className={cn(
          'rounded-sm bg-background/90 backdrop-blur-sm border-foreground/30 text-foreground font-medium tracking-wide uppercase text-xs',
          className
        )}
      >
        {label}
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={cn(
        'rounded-sm border-border text-foreground font-medium tracking-wide text-xs',
        className
      )}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mr-1.5 inline-block" />
      {label}
    </Badge>
  );
}
