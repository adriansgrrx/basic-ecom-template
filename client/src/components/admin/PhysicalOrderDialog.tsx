import type {
  CreatePhysicalOrderRequest,
  OrderDTO,
  PhysicalPaymentMethod,
  Product,
} from '@shared/types';
import { Minus, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { PaymentMethodIcon } from '@/components/commerce/PaymentMethodIcon';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import { formatPrice, getAvailableStock } from '@/lib/format';

interface PhysicalOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  onOrderCreated: (order: OrderDTO) => Promise<void> | void;
}

interface SelectedLineItem {
  key: string;
  productId: string;
  variantSku?: string;
  size?: string;
  color?: string;
  quantity: number;
}

const PAYMENT_OPTIONS: { value: PhysicalPaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'GCASH', label: 'GCash' },
  { value: 'MAYA', label: 'Maya' },
  { value: 'CARD', label: 'Card' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
];

const PH_MOBILE_REGEX = /^(09|\+639)\d{9}$/;

export function PhysicalOrderDialog({
  open,
  onOpenChange,
  products,
  onOrderCreated,
}: PhysicalOrderDialogProps) {
  const [productSearch, setProductSearch] = useState('');
  const [items, setItems] = useState<SelectedLineItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [sendCustomerEmail, setSendCustomerEmail] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PhysicalPaymentMethod | 'NONE'>('NONE');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => getAvailableStock(b) - getAvailableStock(a));
  }, [products, productSearch]);

  const getAllocatedForKey = (productId: string, variantSku?: string) => {
    return items
      .filter((i) =>
        variantSku
          ? i.productId === productId && i.variantSku === variantSku
          : i.productId === productId
      )
      .reduce((sum, i) => sum + i.quantity, 0);
  };

  const handleAddProduct = (product: Product) => {
    if (product.hasVariants) {
      const availableVariant = product.variants.find((v) => {
        const avail = Math.max(0, v.stockCount - v.reservedCount);
        const alreadyInCart = getAllocatedForKey(product.id, v.sku);
        return avail - alreadyInCart > 0;
      });
      if (!availableVariant) {
        toast.error(`No remaining available stock for ${product.name}`);
        return;
      }
      const key = `${product.id}::${availableVariant.sku}`;
      setItems((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            variantSku: availableVariant.sku,
            size: availableVariant.size,
            color: availableVariant.color,
            quantity: 1,
          },
        ];
      });
      return;
    }

    const totalAvail = getAvailableStock(product);
    const alreadyAllocated = getAllocatedForKey(product.id);
    if (totalAvail - alreadyAllocated <= 0) {
      toast.error(`No remaining available stock for ${product.name}`);
      return;
    }

    const key = product.id;
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          size: product.sizes[0],
          color: product.colors[0],
          quantity: 1,
        },
      ];
    });
  };

  const handleUpdateQuantity = (key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const product = productMap.get(item.productId);
          if (!product) return item;
          const maxAvail = getAvailableStock(product, item.variantSku);
          const nextQty = Math.min(maxAvail, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleChangeVariant = (oldKey: string, nextSku: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.key === oldKey);
      if (!target) return prev;
      const product = productMap.get(target.productId);
      const variant = product?.variants.find((v) => v.sku === nextSku);
      if (!product || !variant) return prev;

      const maxAvail = Math.max(0, variant.stockCount - variant.reservedCount);
      if (maxAvail <= 0) {
        toast.error(`${variant.size} / ${variant.color} is sold out`);
        return prev;
      }

      const newKey = `${product.id}::${nextSku}`;
      const existingNew = prev.find((i) => i.key === newKey && i.key !== oldKey);
      if (existingNew) {
        const mergedQty = Math.min(maxAvail, existingNew.quantity + target.quantity);
        return prev
          .filter((i) => i.key !== oldKey)
          .map((i) => (i.key === newKey ? { ...i, quantity: mergedQty } : i));
      }

      return prev.map((i) =>
        i.key === oldKey
          ? {
              ...i,
              key: newKey,
              variantSku: nextSku,
              size: variant.size,
              color: variant.color,
              quantity: Math.min(maxAvail, i.quantity),
            }
          : i
      );
    });
  };

  const handleRemoveItem = (key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  };

  const { totalCount, totalAmount } = useMemo(() => {
    let count = 0;
    let amount = 0;
    for (const item of items) {
      const product = productMap.get(item.productId);
      if (!product) continue;
      count += item.quantity;
      amount += product.price * item.quantity;
    }
    return { totalCount: count, totalAmount: amount };
  }, [items, productMap]);

  const resetForm = () => {
    setProductSearch('');
    setItems([]);
    setCustomerName('');
    setCustomerMobile('');
    setCustomerEmail('');
    setSendCustomerEmail(true);
    setPaymentMethod('NONE');
    setNotes('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (items.length === 0) {
      toast.error('Add at least one product');
      return;
    }

    const trimmedName = customerName.trim();
    if (trimmedName.length < 2) {
      toast.error('Enter a customer name');
      return;
    }

    const trimmedMobile = customerMobile.trim();
    if (trimmedMobile && !PH_MOBILE_REGEX.test(trimmedMobile)) {
      toast.error('Enter a valid PH mobile number (09XXXXXXXXX)');
      return;
    }

    const trimmedEmail = customerEmail.trim();
    const payload: CreatePhysicalOrderRequest = {
      customer: {
        fullName: trimmedName,
        ...(trimmedMobile ? { mobile: trimmedMobile } : {}),
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
      },
      ...(paymentMethod !== 'NONE' ? { paymentMethod } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      sendCustomerEmail: Boolean(trimmedEmail) && sendCustomerEmail,
      items: items.map((item) => ({
        productId: item.productId,
        ...(item.variantSku ? { variantSku: item.variantSku } : {}),
        ...(item.size ? { size: item.size } : {}),
        ...(item.color ? { color: item.color } : {}),
        quantity: item.quantity,
      })),
    };

    setSubmitting(true);
    try {
      const created = await apiRequest<OrderDTO>('/admin/orders/physical', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast.success(`Order ${created.orderNumber} recorded`);
      resetForm();
      onOpenChange(false);
      await onOrderCreated(created);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record physical order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen && !submitting) {
          resetForm();
        }
      }}
    >
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[960px] max-h-[92dvh] flex flex-col gap-0 p-0 overflow-hidden rounded-lg">
        <DialogHeader className="shrink-0 border-b border-border px-4 py-3.5 sm:px-6 text-left">
          <DialogTitle className="text-base font-bold pr-8">Record Physical Order</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
              {/* Left Column: Product Picker & Selected Items */}
              <div className="lg:col-span-7 space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider">
                    Products
                  </Label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search product name or category..."
                      className="min-h-[44px] pl-9 pr-9 rounded-sm text-xs"
                    />
                    {productSearch && (
                      <button
                        type="button"
                        onClick={() => setProductSearch('')}
                        aria-label="Clear product search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="border border-border rounded-sm divide-y divide-border max-h-56 overflow-y-auto">
                    {filteredProducts.length === 0 ? (
                      <div className="p-4 text-center text-xs text-muted-foreground">
                        No products match your search.
                      </div>
                    ) : (
                      filteredProducts.map((product) => {
                        const avail = getAvailableStock(product);
                        const allocated = getAllocatedForKey(product.id);
                        const remaining = Math.max(0, avail - allocated);
                        const soldOut = remaining <= 0;

                        return (
                          <div
                            key={product.id}
                            className="flex items-center justify-between gap-3 p-2.5 hover:bg-muted/30 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {product.images[0] ? (
                                <img
                                  src={product.images[0]}
                                  alt={product.name}
                                  className="w-10 h-10 object-cover rounded-sm border border-border shrink-0 bg-muted"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-sm border border-border shrink-0 bg-muted" />
                              )}
                              <div className="min-w-0">
                                <p className="text-xs font-medium truncate">
                                  {product.name}
                                  {!product.isActive && (
                                    <span className="ml-1.5 text-[10px] text-muted-foreground">
                                      (Hidden)
                                    </span>
                                  )}
                                </p>
                                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                  <span>{formatPrice(product.price)}</span>
                                  <span>•</span>
                                  <span className={soldOut ? 'text-destructive font-medium' : ''}>
                                    {soldOut ? 'Sold out' : `${remaining} left`}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={soldOut}
                              onClick={() => handleAddProduct(product)}
                              className="min-h-[36px] px-3 rounded-sm text-xs shrink-0 gap-1"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </Button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Selected Items */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold uppercase tracking-wider">
                      Selected Items ({totalCount})
                    </Label>
                    {items.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setItems([])}
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                      >
                        Clear all
                      </Button>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <div className="border border-dashed border-border rounded-sm p-5 text-center text-xs text-muted-foreground">
                      No items selected.
                    </div>
                  ) : (
                    <div className="border border-border rounded-sm divide-y divide-border">
                      {items.map((item) => {
                        const product = productMap.get(item.productId);
                        if (!product) return null;
                        const maxAvail = getAvailableStock(product, item.variantSku);

                        return (
                          <div key={item.key} className="p-3 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold truncate">{product.name}</p>
                                <p className="text-[11px] text-muted-foreground">
                                  {formatPrice(product.price)} each • Max {maxAvail}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-semibold tabular-nums">
                                  {formatPrice(product.price * item.quantity)}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Remove ${product.name}`}
                                  onClick={() => handleRemoveItem(item.key)}
                                  className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                {product.hasVariants ? (
                                  <Select
                                    value={item.variantSku}
                                    onValueChange={(sku) => handleChangeVariant(item.key, sku)}
                                  >
                                    <SelectTrigger className="h-9 min-w-[150px] rounded-sm text-xs">
                                      <SelectValue placeholder="Variant" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {product.variants.map((v) => {
                                        const vAvail = Math.max(0, v.stockCount - v.reservedCount);
                                        return (
                                          <SelectItem
                                            key={v.sku}
                                            value={v.sku}
                                            disabled={vAvail <= 0}
                                            className="text-xs"
                                          >
                                            {v.size} / {v.color} ({vAvail} left)
                                          </SelectItem>
                                        );
                                      })}
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <>
                                    {product.sizes.length > 0 && (
                                      <Select
                                        value={item.size ?? product.sizes[0]}
                                        onValueChange={(size) =>
                                          setItems((prev) =>
                                            prev.map((i) =>
                                              i.key === item.key ? { ...i, size } : i
                                            )
                                          )
                                        }
                                      >
                                        <SelectTrigger className="h-9 w-24 rounded-sm text-xs">
                                          <SelectValue placeholder="Size" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {product.sizes.map((s) => (
                                            <SelectItem key={s} value={s} className="text-xs">
                                              {s}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    )}
                                    {product.colors.length > 0 && (
                                      <Select
                                        value={item.color ?? product.colors[0]}
                                        onValueChange={(color) =>
                                          setItems((prev) =>
                                            prev.map((i) =>
                                              i.key === item.key ? { ...i, color } : i
                                            )
                                          )
                                        }
                                      >
                                        <SelectTrigger className="h-9 w-28 rounded-sm text-xs">
                                          <SelectValue placeholder="Color" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {product.colors.map((c) => (
                                            <SelectItem key={c} value={c} className="text-xs">
                                              {c}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    )}
                                  </>
                                )}
                              </div>

                              <div className="flex items-center rounded-sm border border-input bg-background">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleUpdateQuantity(item.key, -1)}
                                  aria-label="Decrease quantity"
                                  className="h-9 w-9 rounded-none border-r border-input"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </Button>
                                <span className="w-10 text-center text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  disabled={item.quantity >= maxAvail}
                                  onClick={() => handleUpdateQuantity(item.key, 1)}
                                  aria-label="Increase quantity"
                                  className="h-9 w-9 rounded-none border-l border-input"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Customer & Record Details */}
              <div className="lg:col-span-5 lg:border-l lg:border-border lg:pl-6 space-y-4">
                <Label className="text-xs font-semibold uppercase tracking-wider block">
                  Customer &amp; Sale
                </Label>

                <div className="space-y-1.5">
                  <Label htmlFor="physCustomerName" className="text-xs">
                    Customer Name *
                  </Label>
                  <Input
                    id="physCustomerName"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Juan Dela Cruz or Walk-in"
                    className="min-h-[44px] rounded-sm text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="physCustomerMobile" className="text-xs">
                    Mobile Number
                  </Label>
                  <Input
                    id="physCustomerMobile"
                    value={customerMobile}
                    onChange={(e) => setCustomerMobile(e.target.value)}
                    placeholder="09XXXXXXXXX"
                    className="min-h-[44px] rounded-sm text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="physCustomerEmail" className="text-xs">
                    Email
                  </Label>
                  <Input
                    id="physCustomerEmail"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="min-h-[44px] rounded-sm text-xs"
                  />
                </div>

                {customerEmail.trim() && (
                  <label className="flex items-center justify-between gap-3 p-2.5 border border-border rounded-sm bg-muted/20 text-xs cursor-pointer">
                    <span>Email purchase receipt to customer</span>
                    <Switch
                      checked={sendCustomerEmail}
                      onCheckedChange={setSendCustomerEmail}
                    />
                  </label>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Payment Method</Label>
                  <Select
                    value={paymentMethod}
                    onValueChange={(v) => setPaymentMethod(v as PhysicalPaymentMethod | 'NONE')}
                  >
                    <SelectTrigger className="min-h-[44px] rounded-sm text-xs">
                      <SelectValue placeholder="Not specified" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE" className="text-xs">
                        Not specified
                      </SelectItem>
                      {PAYMENT_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value} className="text-xs">
                          <span className="inline-flex items-center gap-2">
                            <PaymentMethodIcon method={opt.value} size="sm" />
                            <span>{opt.label}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="physNotes" className="text-xs">
                    Order Notes
                  </Label>
                  <Textarea
                    id="physNotes"
                    rows={2}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Pop-up booth sale, receipt #102..."
                    className="rounded-sm text-xs"
                  />
                </div>

                <div className="border border-border rounded-sm p-3.5 bg-muted/20 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Items</span>
                    <span className="font-medium">{totalCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm font-bold border-t border-border pt-2">
                    <span>Total</span>
                    <span className="tabular-nums">{formatPrice(totalAmount)}</span>
                  </div>
                  <p className="pt-1 text-[11px] text-muted-foreground">
                    Deducts stock immediately and marks completed.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="shrink-0 border-t border-border bg-muted/20 px-4 py-3 sm:px-6 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="min-h-[44px] px-4 rounded-sm text-xs uppercase tracking-wider"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || items.length === 0}
              className="min-h-[44px] px-6 rounded-sm text-xs font-semibold uppercase tracking-wider"
            >
              {submitting ? 'Recording...' : 'Record Physical Order'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
