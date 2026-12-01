import { Icon } from '@iconify/react';
import type { FulfillmentMethod, PaymentMethod } from '@shared/types';
import gcashLogo from '@/assets/payments/gcash.png';
import mayaLogo from '@/assets/payments/maya.png';
import { cn } from '@/lib/utils';

interface PaymentMethodIconProps {
  method: PaymentMethod;
  fulfillmentMethod?: FulfillmentMethod;
  size?: 'sm' | 'md';
  className?: string;
}

export function PaymentMethodIcon({
  method,
  fulfillmentMethod,
  size = 'md',
  className,
}: PaymentMethodIconProps) {
  const tileSize = size === 'sm' ? 'h-6 w-6' : 'h-9 w-9';

  if (method === 'GCASH') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex items-center justify-center rounded-[4px] bg-[#007DFE] overflow-hidden shrink-0 select-none',
          size === 'sm' ? 'p-0.5' : 'p-1',
          tileSize,
          className
        )}
      >
        <img
          src={gcashLogo}
          alt=""
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  if (method === 'MAYA') {
    return (
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex items-center justify-center rounded-[4px] bg-[#FFFFFF] border border-border/60 overflow-hidden shrink-0 select-none',
          size === 'sm' ? 'p-1' : 'p-1.5',
          tileSize,
          className
        )}
      >
        <img
          src={mayaLogo}
          alt=""
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  if (method === 'CASH') {
    const label = fulfillmentMethod === 'DELIVERY' ? 'COD' : 'CASH';
    return (
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex items-center justify-center rounded-[4px] bg-[#3EA36B] text-white font-extrabold tracking-tight shrink-0 select-none leading-none',
          tileSize,
          size === 'sm' ? 'text-[6.5px]' : label === 'COD' ? 'text-[10px]' : 'text-[9px]',
          className
        )}
      >
        {label}
      </span>
    );
  }

  const iconName = method === 'CARD' ? 'mdi:credit-card' : 'mdi:bank';

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex items-center justify-center rounded-[4px] bg-[#F3F4F6] text-[#18181B] shrink-0 select-none',
        tileSize,
        className
      )}
    >
      <Icon icon={iconName} className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} />
    </span>
  );
}
