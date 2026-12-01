import type { OrderDTO, OrderStatus, PaymentMethod } from '@shared/types';
import { Check, Copy, Loader2, Package } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PaymentMethodIcon } from '@/components/commerce/PaymentMethodIcon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatPrice } from '@/lib/format';

interface OrderDetailDialogProps {
  order: OrderDTO | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStatusChange: (
    orderId: string,
    nextStatus: OrderStatus,
    note?: string
  ) => Promise<boolean | void>;
  updatingStatus: OrderStatus | null;
}

const CONFIRMED_STATUS_TRANSITIONS = new Set<OrderStatus>([
  'CANCELLED',
  'CONFIRMED',
  'DELIVERED',
  'COMPLETED',
]);

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatTimelineDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatStatusLabel(status: OrderStatus): string {
  return status.replace(/_/g, ' ');
}

function getStatusBadgeVariant(
  status: OrderStatus
): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (status === 'CANCELLED') return 'destructive';
  if (status === 'DELIVERED' || status === 'COMPLETED') return 'secondary';
  if (status === 'NEW_ORDER') return 'default';
  return 'outline';
}

function formatPaymentLabel(
  method: PaymentMethod,
  fulfillmentMethod: OrderDTO['fulfillmentMethod']
): string {
  if (method === 'CASH') {
    if (fulfillmentMethod === 'PICKUP') return 'Cash on Pickup';
    if (fulfillmentMethod === 'DELIVERY') return 'Cash on Delivery';
    return 'Cash';
  }
  if (method === 'GCASH') return 'GCash';
  if (method === 'MAYA') return 'Maya';
  if (method === 'BANK_TRANSFER') return 'Bank Transfer';
  if (method === 'CARD') return 'Card';
  return method;
}

export function OrderDetailDialog({
  order,
  open,
  onOpenChange,
  onStatusChange,
  updatingStatus,
}: OrderDetailDialogProps) {
  const [statusNote, setStatusNote] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmStatus, setConfirmStatus] = useState<OrderStatus | null>(null);

  useEffect(() => {
    setStatusNote('');
    setCopiedKey(null);
    setConfirmStatus(null);
  }, [order?.id, open]);

  const totalItemCount = useMemo(() => {
    if (!order) return 0;
    return order.items.reduce((sum, item) => sum + item.quantity, 0);
  }, [order]);

  const fullAddress = useMemo(() => {
    if (!order?.shippingAddress) return '';
    const { street, barangay, city, province } = order.shippingAddress;
    return `${street}, Brgy. ${barangay}, ${city}, ${province}`;
  }, [order]);

  const timelineEntries = useMemo(() => {
    if (!order?.statusHistory?.length) return [];
    return [...order.statusHistory].reverse();
  }, [order]);

  const handleCopy = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast.success(`${label} copied`);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1600);
    } catch {
      toast.error(`Unable to copy ${label.toLowerCase()}`);
    }
  };

  const executeStatusChange = async (nextStatus: OrderStatus): Promise<boolean> => {
    if (!order || updatingStatus) return false;
    const result = await onStatusChange(order.id, nextStatus, statusNote.trim() || undefined);
    if (result === false) return false;
    setStatusNote('');
    return true;
  };

  const handleStatusActionClick = (nextStatus: OrderStatus) => {
    if (!order || updatingStatus) return;
    if (CONFIRMED_STATUS_TRANSITIONS.has(nextStatus)) {
      setConfirmStatus(nextStatus);
      return;
    }
    void executeStatusChange(nextStatus);
  };

  const confirmDialogConfig = useMemo(() => {
    if (!order || !confirmStatus) return null;
    const itemWord = totalItemCount === 1 ? 'item' : 'items';

    if (confirmStatus === 'CANCELLED') {
      if (order.status === 'NEW_ORDER') {
        return {
          title: `Cancel Order ${order.orderNumber}?`,
          description: `This will cancel order ${order.orderNumber} and release its reserved inventory (${totalItemCount} ${itemWord}) back to available stock. This action cannot be undone.`,
          confirmLabel: 'Cancel Order',
          pendingLabel: 'Cancelling...',
          variant: 'destructive' as const,
        };
      }
      if (order.status === 'COMPLETED') {
        return {
          title: `Void & Restock Order ${order.orderNumber}?`,
          description: `This will void order ${order.orderNumber} and restock its ${totalItemCount} ${itemWord} back into inventory. This action cannot be undone.`,
          confirmLabel: 'Void & Restock',
          pendingLabel: 'Voiding...',
          variant: 'destructive' as const,
        };
      }
      return {
        title: `Cancel Order ${order.orderNumber}?`,
        description: `This will cancel order ${order.orderNumber} and restock its ${totalItemCount} ${itemWord} back into inventory. This action cannot be undone.`,
        confirmLabel: 'Cancel Order',
        pendingLabel: 'Cancelling...',
        variant: 'destructive' as const,
      };
    }

    if (confirmStatus === 'CONFIRMED') {
      return {
        title: `Confirm Order ${order.orderNumber}?`,
        description: `Confirming will deduct ${totalItemCount} ${itemWord} from inventory and move this order into fulfillment.`,
        confirmLabel: 'Confirm Order',
        pendingLabel: 'Confirming...',
        variant: 'default' as const,
      };
    }

    if (confirmStatus === 'DELIVERED') {
      return {
        title: `Mark Order ${order.orderNumber} as Delivered?`,
        description: `This marks order ${order.orderNumber} as delivered and closes out its fulfillment lifecycle.`,
        confirmLabel: 'Mark Delivered',
        pendingLabel: 'Updating...',
        variant: 'default' as const,
      };
    }

    if (confirmStatus === 'COMPLETED') {
      return {
        title: `Mark Order ${order.orderNumber} as Picked Up?`,
        description: `This marks order ${order.orderNumber} as picked up and completes the order.`,
        confirmLabel: 'Mark Picked Up',
        pendingLabel: 'Updating...',
        variant: 'default' as const,
      };
    }

    return null;
  }, [order, confirmStatus, totalItemCount]);

  const isBusy = Boolean(updatingStatus);
  const isTerminal = order ? order.status === 'DELIVERED' || order.status === 'CANCELLED' : true;
  const canCancel = order ? order.status !== 'CANCELLED' && order.status !== 'DELIVERED' : false;

  const channelLabel = order
    ? order.orderChannel === 'PHYSICAL'
      ? 'Physical'
      : order.fulfillmentMethod === 'PICKUP'
        ? 'Online · Store Pickup'
        : 'Online · Delivery'
    : '';

  const primaryActions = useMemo(() => {
    if (!order) return [];
    const actions: { status: OrderStatus; label: string }[] = [];

    if (order.status === 'NEW_ORDER') {
      actions.push({ status: 'CONFIRMED', label: 'Confirm Order' });
    }
    if (order.status === 'CONFIRMED') {
      actions.push({ status: 'PREPARING', label: 'Mark Preparing' });
    }
    if (
      (order.status === 'CONFIRMED' || order.status === 'PREPARING') &&
      order.fulfillmentMethod === 'PICKUP'
    ) {
      actions.push({ status: 'READY_FOR_PICKUP', label: 'Mark Ready for Pickup' });
    }
    if (order.status === 'READY_FOR_PICKUP') {
      actions.push({ status: 'COMPLETED', label: 'Mark Picked Up' });
    }
    if (
      (order.status === 'CONFIRMED' || order.status === 'PREPARING') &&
      order.fulfillmentMethod !== 'PICKUP'
    ) {
      actions.push({ status: 'SHIPPED', label: 'Mark Shipped' });
    }
    if (order.status === 'SHIPPED') {
      actions.push({ status: 'DELIVERED', label: 'Mark Delivered' });
    }

    return actions;
  }, [order]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] max-w-[960px] max-h-[92dvh] lg:h-[min(85vh,620px)] flex flex-col gap-0 p-0 overflow-hidden rounded-lg">
        {order && (
          <>
            {/* Sticky Header */}
            <DialogHeader className="shrink-0 border-b border-border px-4 py-3.5 sm:px-6 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                <div className="flex items-center gap-1.5 min-w-0">
                  <DialogTitle className="text-base font-bold tracking-tight">
                    Order {order.orderNumber}
                  </DialogTitle>
                  <button
                    type="button"
                    onClick={() => void handleCopy('orderNumber', order.orderNumber, 'Order #')}
                    aria-label="Copy order number"
                    title="Copy order number"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    {copiedKey === 'orderNumber' ? (
                      <Check className="h-3.5 w-3.5 text-foreground" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <Badge
                  variant={getStatusBadgeVariant(order.status)}
                  className="rounded-sm text-[11px] uppercase tracking-wide"
                >
                  {formatStatusLabel(order.status)}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground pt-0.5">
                {channelLabel} · Placed {formatDateTime(order.createdAt)}
              </p>
            </DialogHeader>

            {/* Scrollable 2-Column Body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
                {/* Left Column: Items & Totals + Customer & Fulfillment */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Order Items Card */}
                  <div className="rounded-sm border border-border bg-background overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-border bg-muted/30 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        Order Items
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="divide-y divide-border">
                      {order.items.map((item, idx) => {
                        const variantLabel = [item.size, item.color].filter(Boolean).join(' / ');
                        return (
                          <div
                            key={`${item.productId}-${item.variantSku ?? idx}`}
                            className="flex items-center gap-3 px-3.5 py-2.5"
                          >
                            <div className="h-12 w-12 shrink-0 rounded-sm border border-border bg-muted/40 overflow-hidden flex items-center justify-center">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <Package className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-foreground truncate">
                                {item.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground mt-0.5">
                                {variantLabel && <span>{variantLabel}</span>}
                                {variantLabel && <span>·</span>}
                                <span className="tabular-nums">
                                  {formatPrice(item.price)} × {item.quantity}
                                </span>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-xs font-semibold tabular-nums">
                                {formatPrice(item.price * item.quantity)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="px-3.5 py-2.5 border-t border-border bg-muted/20 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Total
                      </span>
                      <span className="text-sm font-bold tabular-nums">
                        {formatPrice(order.total)}
                      </span>
                    </div>
                  </div>

                  {/* Customer & Fulfillment Card */}
                  <div className="rounded-sm border border-border bg-background overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-border bg-muted/30">
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        Customer & Fulfillment
                      </span>
                    </div>

                    <div className="p-3.5 space-y-3 text-xs">
                      {/* Customer Identity & Contact */}
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          {order.customer.fullName}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                          {order.customer.mobile && (
                            <div className="inline-flex items-center gap-1">
                              <a
                                href={`tel:${order.customer.mobile}`}
                                className="hover:text-foreground underline-offset-2 hover:underline tabular-nums"
                              >
                                {order.customer.mobile}
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopy('mobile', order.customer.mobile ?? '', 'Mobile')
                                }
                                aria-label="Copy mobile number"
                                title="Copy mobile number"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-sm hover:bg-muted hover:text-foreground transition-colors"
                              >
                                {copiedKey === 'mobile' ? (
                                  <Check className="h-3 w-3 text-foreground" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          )}

                          {order.customer.email && (
                            <a
                              href={`mailto:${order.customer.email}`}
                              className="hover:text-foreground underline-offset-2 hover:underline truncate"
                            >
                              {order.customer.email}
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Fulfillment & Payment Summary */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2.5 border-t border-border">
                        <div className="space-y-0.5">
                          <p className="text-muted-foreground">Fulfillment</p>
                          <p className="font-medium text-foreground">
                            {order.fulfillmentMethod === 'DELIVERY'
                              ? 'Delivery'
                              : order.fulfillmentMethod === 'PICKUP'
                                ? 'Store Pickup'
                                : 'In-Store Purchase'}
                          </p>
                        </div>

                        <div className="space-y-0.5">
                          <p className="text-muted-foreground">Payment</p>
                          {order.paymentMethod ? (
                            <p className="font-medium text-foreground inline-flex items-center gap-1.5">
                              <PaymentMethodIcon method={order.paymentMethod} size="sm" />
                              <span>
                                {formatPaymentLabel(order.paymentMethod, order.fulfillmentMethod)}
                              </span>
                            </p>
                          ) : (
                            <p className="text-muted-foreground">Not specified</p>
                          )}
                        </div>
                      </div>

                      {/* Shipping Address or Pickup Schedule */}
                      {order.fulfillmentMethod === 'PICKUP' && order.pickupSchedule && (
                        <div className="pt-2.5 border-t border-border space-y-0.5">
                          <p className="text-muted-foreground">Pickup schedule</p>
                          <p className="text-foreground font-medium">{order.pickupSchedule}</p>
                        </div>
                      )}

                      {order.fulfillmentMethod !== 'PICKUP' && order.shippingAddress && (
                        <div className="pt-2.5 border-t border-border flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-muted-foreground">Delivery address</p>
                            <p className="text-foreground leading-relaxed">{fullAddress}</p>
                            {order.shippingAddress.landmarks && (
                              <p className="text-muted-foreground">
                                Landmarks: {order.shippingAddress.landmarks}
                              </p>
                            )}
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleCopy('address', fullAddress, 'Address')}
                            className="h-7 px-2 text-[11px] gap-1 shrink-0 text-muted-foreground hover:text-foreground"
                          >
                            {copiedKey === 'address' ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </Button>
                        </div>
                      )}

                      {/* Customer Notes */}
                      {order.notes && (
                        <div className="pt-2.5 border-t border-border space-y-0.5">
                          <p className="text-muted-foreground">Order notes</p>
                          <p className="text-foreground whitespace-pre-wrap">{order.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: Status Note & Visual Status Timeline */}
                <div className="lg:col-span-5 lg:border-l lg:border-border lg:pl-6 space-y-5">
                  {!isTerminal && (
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="orderStatusNote"
                        className="text-xs font-semibold uppercase tracking-wider"
                      >
                        Status Note
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Optional. Included in the customer status email.
                      </p>
                      <Textarea
                        id="orderStatusNote"
                        rows={3}
                        disabled={isBusy}
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder={
                          order.status === 'COMPLETED'
                            ? 'e.g. Returned / voided in-store'
                            : 'e.g. J&T Tracking #123456789 or cancellation reason'
                        }
                        className="rounded-sm text-xs resize-none"
                      />
                    </div>
                  )}

                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider">
                      Status Timeline
                    </p>

                    {timelineEntries.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No updates yet.</p>
                    ) : (
                      <ol className="relative pl-5 space-y-4 before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-px before:bg-border">
                        {timelineEntries.map((entry, idx) => {
                          const isLatest = idx === 0;
                          const isCancelledEntry = entry.status === 'CANCELLED';
                          return (
                            <li
                              key={`${entry.status}-${entry.timestamp}-${idx}`}
                              className="relative"
                            >
                              <span
                                className={`absolute -left-5 top-1 h-3 w-3 rounded-full border-2 border-background ${
                                  isLatest
                                    ? isCancelledEntry
                                      ? 'bg-destructive'
                                      : 'bg-foreground'
                                    : 'bg-muted-foreground/40'
                                }`}
                              />
                              <div className="space-y-0.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`text-xs uppercase tracking-wide ${
                                      isLatest
                                        ? 'font-semibold text-foreground'
                                        : 'font-medium text-muted-foreground'
                                    }`}
                                  >
                                    {formatStatusLabel(entry.status)}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                                    {formatTimelineDate(entry.timestamp)}
                                  </span>
                                </div>
                                {entry.note && (
                                  <p className="text-xs text-muted-foreground leading-relaxed">
                                    {entry.note}
                                  </p>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-border bg-muted/20 px-4 py-3 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-center">
                {canCancel && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={isBusy}
                    onClick={() => handleStatusActionClick('CANCELLED')}
                    className="w-full sm:w-auto min-h-[44px] px-4 rounded-sm text-xs uppercase tracking-wider gap-1.5"
                  >
                    {updatingStatus === 'CANCELLED' && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>
                      {order.status === 'COMPLETED' ? 'Void & Restock' : 'Cancel Order'}
                    </span>
                  </Button>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => onOpenChange(false)}
                  className="min-h-[44px] px-4 rounded-sm text-xs uppercase tracking-wider"
                >
                  Close
                </Button>

                {primaryActions.map((action) => (
                  <Button
                    key={action.status}
                    type="button"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => handleStatusActionClick(action.status)}
                    className="min-h-[44px] px-5 rounded-sm text-xs font-semibold uppercase tracking-wider gap-1.5"
                  >
                    {updatingStatus === action.status && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>{action.label}</span>
                  </Button>
                ))}
              </div>
            </div>
          </>
        )}
      </DialogContent>

      {confirmDialogConfig && confirmStatus && (
        <ConfirmDialog
          open={Boolean(confirmStatus)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setConfirmStatus(null);
          }}
          title={confirmDialogConfig.title}
          description={confirmDialogConfig.description}
          confirmLabel={confirmDialogConfig.confirmLabel}
          pendingLabel={confirmDialogConfig.pendingLabel}
          variant={confirmDialogConfig.variant}
          loading={updatingStatus === confirmStatus}
          onConfirm={() => executeStatusChange(confirmStatus)}
        />
      )}
    </Dialog>
  );
}
