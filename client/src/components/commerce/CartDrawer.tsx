import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatPrice } from '@/lib/format';
import { useCartStore } from '@/store/useCartStore';

export function CartDrawer() {
  const navigate = useNavigate();
  const {
    items,
    isDrawerOpen,
    setDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
  } = useCartStore();

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleExplore = () => {
    closeDrawer();
    navigate('/products');
  };

  const handleCheckout = () => {
    closeDrawer();
    navigate('/checkout');
  };

  return (
    <Sheet open={isDrawerOpen} onOpenChange={setDrawerOpen}>
      <SheetContent
        side="right"
        hideCloseButton
        className="w-full sm:max-w-[440px] p-0 flex flex-col bg-background"
      >
        <SheetHeader className="flex flex-row items-center justify-between space-y-0 px-6 py-4 border-b border-border text-left shrink-0">
          <SheetTitle className="text-base font-semibold tracking-wide text-foreground">
            Shopping Bag {items.length > 0 ? `(${items.reduce((s, i) => s + i.quantity, 0)})` : ''}
          </SheetTitle>
          <SheetClose
            aria-label="Close shopping bag"
            className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-sm text-foreground/80 hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            <X className="h-6 w-6 stroke-[1.75]" />
            <span className="sr-only">Close</span>
          </SheetClose>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm text-muted-foreground mb-5">Your bag is empty</p>
            <Button
              variant="outline"
              onClick={handleExplore}
              className="min-h-[44px] px-6 text-xs font-medium tracking-wide rounded-sm border-foreground text-foreground hover:bg-primary hover:text-primary-foreground"
            >
              Explore products
            </Button>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1 px-6 py-4">
              <div className="space-y-5">
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantSku ?? 'default'}`}
                    className="flex gap-4 items-start"
                  >
                    <div className="w-16 h-20 bg-secondary flex-shrink-0 overflow-hidden">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[80px]">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-foreground leading-snug">
                            {item.name}
                          </h4>
                          {(item.size || item.color) && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {[item.size, item.color].filter(Boolean).join(' / ')}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => removeItem(item.productId, item.variantSku)}
                          className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center border border-border bg-background">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                              updateQuantity(item.productId, item.variantSku, item.quantity - 1)
                            }
                            className="min-h-[44px] w-10 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center text-sm font-medium text-foreground">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={item.quantity >= item.maxAvailable}
                            onClick={() =>
                              updateQuantity(item.productId, item.variantSku, item.quantity + 1)
                            }
                            className="min-h-[44px] w-10 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="text-sm font-semibold text-foreground">
                          {formatPrice(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className="p-6 border-t border-border space-y-4 bg-background">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-base font-bold text-foreground">
                  {formatPrice(subtotal)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">No online payment required.</p>
              <Button
                onClick={handleCheckout}
                className="w-full min-h-[44px] rounded-sm text-xs font-semibold tracking-wider uppercase"
              >
                Checkout
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
