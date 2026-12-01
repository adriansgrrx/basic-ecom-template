import type {
  DirectFulfillmentMethod,
  DirectPaymentMethod,
  OrderDTO,
} from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import {
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { buildMerchantOrderForwardUrl, submitCheckoutOrder } from '@/adapters/checkoutAdapter';
import { PaymentMethodIcon } from '@/components/commerce/PaymentMethodIcon';
import {
  isTurnstileRequired,
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from '@/components/security/TurnstileWidget';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  formatPickupDateTime,
  PickupDateTimePicker,
} from '@/components/date-time-range-picker';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { trackPurchase } from '@/lib/analytics';
import { formatPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCartStore } from '@/store/useCartStore';
import { useStoreContentStore } from '@/store/useStoreContentStore';

const PH_MOBILE_REGEX = /^(09|\+639)\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DIRECT_PAYMENT_OPTIONS: {
  value: DirectPaymentMethod;
  label: string;
  pickupLabel?: string;
  deliveryLabel?: string;
  description: string;
}[] = [
  {
    value: 'CASH',
    label: 'Cash / COD',
    deliveryLabel: 'Cash on Delivery',
    pickupLabel: 'Cash on Pickup',
    description: 'Pay in cash upon receipt',
  },
  {
    value: 'GCASH',
    label: 'GCash',
    description: 'Send via GCash after confirmation',
  },
  {
    value: 'MAYA',
    label: 'Maya',
    description: 'Send via Maya after confirmation',
  },
  {
    value: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    description: 'BPI / BDO / InstaPay transfer',
  },
];

function formatOrderPaymentMethod(order: OrderDTO): string | null {
  if (!order.paymentMethod) return null;
  if (order.paymentMethod === 'CASH') {
    return order.fulfillmentMethod === 'PICKUP' ? 'Cash on Pickup' : 'Cash on Delivery';
  }
  const labels: Record<string, string> = {
    GCASH: 'GCash',
    MAYA: 'Maya',
    CARD: 'Card',
    BANK_TRANSFER: 'Bank Transfer',
  };
  return labels[order.paymentMethod] ?? order.paymentMethod;
}

type CheckoutField =
  | 'fullName'
  | 'mobile'
  | 'email'
  | 'street'
  | 'barangay'
  | 'city'
  | 'province'
  | 'pickupDate';
type CheckoutErrors = Partial<Record<CheckoutField, string>>;

function validateCheckoutField(field: CheckoutField, value: string): string | undefined {
  const trimmed = value.trim();
  switch (field) {
    case 'fullName':
      return trimmed ? undefined : 'Full name is required.';
    case 'mobile': {
      const cleaned = trimmed.replace(/\s+/g, '');
      if (!cleaned) return 'Mobile number is required.';
      if (!PH_MOBILE_REGEX.test(cleaned)) {
        return 'Enter a valid mobile number (09XXXXXXXXX).';
      }
      return undefined;
    }
    case 'email':
      if (!trimmed) return 'Email address is required.';
      if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address.';
      return undefined;
    case 'street':
      return trimmed ? undefined : 'Street, unit, or house number is required.';
    case 'barangay':
      return trimmed ? undefined : 'Barangay is required.';
    case 'city':
      return trimmed ? undefined : 'City or municipality is required.';
    case 'province':
      return trimmed ? undefined : 'Province or Metro area is required.';
    case 'pickupDate':
      return trimmed ? undefined : 'Select a pickup date.';
  }
}

export function CheckoutPage() {
  const { items, notes, setNotes, updateQuantity, removeItem, clearCart } = useCartStore();
  const { content } = useStoreContentStore();

  const storePickupEnabled =
    content.enableStorePickup ?? storeConfig.features.enableStorePickup ?? true;
  const pickupAddress =
    content.businessAddress?.trim() || storeConfig.meta.businessAddress || '';

  const [fulfillmentMethod, setFulfillmentMethod] = useState<DirectFulfillmentMethod>('DELIVERY');
  const [paymentMethod, setPaymentMethod] = useState<DirectPaymentMethod>('CASH');
  const [pickupDate, setPickupDate] = useState<Date | undefined>(undefined);
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [street, setStreet] = useState('');
  const [barangay, setBarangay] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [landmarks, setLandmarks] = useState('');
  const [fieldErrors, setFieldErrors] = useState<CheckoutErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderDTO | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileWidgetHandle>(null);

  const effectiveFulfillment: DirectFulfillmentMethod = storePickupEnabled
    ? fulfillmentMethod
    : 'DELIVERY';

  const handleFieldChange = (
    field: CheckoutField,
    value: string,
    setter: (next: string) => void
  ) => {
    setter(value);
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({
        ...prev,
        [field]: validateCheckoutField(field, value),
      }));
    }
  };

  const handleFieldBlur = (field: CheckoutField, value: string) => {
    const error = validateCheckoutField(field, value);
    setFieldErrors((prev) => ({ ...prev, [field]: error }));
  };

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  if (confirmedOrder) {
    const forwardUrl = buildMerchantOrderForwardUrl(confirmedOrder);
    return (
      <div className="max-w-2xl mx-auto px-6 py-16">
        <Card className="rounded-sm border-border">
          <CardHeader className="text-center space-y-3 pb-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-foreground" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight">
              Order Submitted: {confirmedOrder.orderNumber}
            </CardTitle>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              Reserved for {confirmedOrder.customer.fullName}. We will contact{' '}
              {confirmedOrder.customer.mobile} to confirm.
            </p>
          </CardHeader>
          <CardContent className="space-y-6 pt-4">
            <Separator />
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fulfillment</span>
                <span className="font-medium">
                  {confirmedOrder.fulfillmentMethod === 'PICKUP' ? 'Store Pickup' : 'Delivery'}
                </span>
              </div>
              {formatOrderPaymentMethod(confirmedOrder) && (
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Preferred Payment</span>
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {confirmedOrder.paymentMethod && (
                      <PaymentMethodIcon
                        method={confirmedOrder.paymentMethod}
                        fulfillmentMethod={confirmedOrder.fulfillmentMethod}
                        size="sm"
                      />
                    )}
                    <span>{formatOrderPaymentMethod(confirmedOrder)}</span>
                  </span>
                </div>
              )}
              {confirmedOrder.fulfillmentMethod === 'PICKUP' ? (
                <>
                  {pickupAddress && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Pickup Location</span>
                      <span className="text-right font-medium max-w-[65%]">{pickupAddress}</span>
                    </div>
                  )}
                  {confirmedOrder.pickupSchedule && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Preferred Schedule</span>
                      <span className="text-right font-medium max-w-[65%]">
                        {confirmedOrder.pickupSchedule}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                confirmedOrder.shippingAddress && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Delivery Address</span>
                    <span className="text-right font-medium max-w-[65%]">
                      {confirmedOrder.shippingAddress.street}, Brgy.{' '}
                      {confirmedOrder.shippingAddress.barangay},{' '}
                      {confirmedOrder.shippingAddress.city},{' '}
                      {confirmedOrder.shippingAddress.province}
                    </span>
                  </div>
                )
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Amount</span>
                <span className="font-bold text-sm">{formatPrice(confirmedOrder.total)}</span>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                asChild
                variant={forwardUrl ? 'outline' : 'default'}
                className="flex-1 min-h-[44px] rounded-sm text-xs font-semibold uppercase tracking-wider"
              >
                <Link to="/products">Continue Shopping</Link>
              </Button>
              {forwardUrl && (
                <Button
                  asChild
                  className="flex-1 min-h-[44px] rounded-sm text-xs font-semibold uppercase tracking-wider gap-2"
                >
                  <a href={forwardUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="w-4 h-4" />
                    <span>Send Order to Merchant</span>
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-5">
        <h1 className="text-2xl font-bold tracking-tight">Your bag is empty</h1>
        <p className="text-sm text-muted-foreground">Add items to your bag to check out.</p>
        <Button asChild className="min-h-[44px] px-7 rounded-sm text-xs uppercase tracking-wider">
          <Link to="/products">Explore Products</Link>
        </Button>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const values: Record<CheckoutField, string> = {
      fullName,
      mobile,
      email,
      street,
      barangay,
      city,
      province,
      pickupDate: pickupDate ? pickupDate.toISOString() : '',
    };

    const nextErrors: CheckoutErrors = {};
    const orderedFields: CheckoutField[] =
      effectiveFulfillment === 'PICKUP'
        ? ['fullName', 'mobile', 'email', 'pickupDate']
        : ['fullName', 'mobile', 'email', 'street', 'barangay', 'city', 'province'];

    for (const field of orderedFields) {
      const error = validateCheckoutField(field, values[field]);
      if (error) nextErrors[field] = error;
    }

    setFieldErrors(nextErrors);

    const firstInvalidField = orderedFields.find((field) => Boolean(nextErrors[field]));
    if (firstInvalidField) {
      toast.error('Check the highlighted fields.');
      document.getElementById(firstInvalidField)?.focus();
      return;
    }

    if (isTurnstileRequired && !turnstileToken) {
      toast.error('Complete the security check.');
      return;
    }

    const cleanedMobile = mobile.trim().replace(/\s+/g, '');

    setSubmitting(true);
    try {
      const order = await submitCheckoutOrder({
        fulfillmentMethod: effectiveFulfillment,
        paymentMethod,
        customer: {
          fullName: fullName.trim(),
          mobile: cleanedMobile,
          email: email.trim(),
        },
        ...(effectiveFulfillment === 'DELIVERY'
          ? {
              shippingAddress: {
                street: street.trim(),
                barangay: barangay.trim(),
                city: city.trim(),
                province: province.trim(),
                landmarks: landmarks.trim() || undefined,
              },
            }
          : {
              pickupSchedule: formatPickupDateTime(pickupDate) || undefined,
            }),
        notes: notes.trim() || undefined,
        items: items.map((i) => ({
          productId: i.productId,
          variantSku: i.variantSku,
          quantity: i.quantity,
        })),
        ...(turnstileToken ? { 'cf-turnstile-response': turnstileToken } : {}),
      });

      clearCart();
      setConfirmedOrder(order);
      trackPurchase({
        orderNumber: order.orderNumber,
        total: order.total,
        itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      });
      toast.success(`Order ${order.orderNumber} placed!`);
    } catch (err) {
      turnstileRef.current?.reset();
      toast.error(err instanceof Error ? err.message : 'Unable to submit order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10 pb-24">
      <div className="flex items-baseline justify-between mb-8">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Checkout
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            No online payment required. Submit to reserve your items.
          </p>
        </div>
        <Link
          to="/products"
          className="text-xs text-foreground underline underline-offset-4 hover:opacity-70"
        >
          Continue shopping
        </Link>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12"
      >
        <div className="lg:col-span-7 space-y-6">
          <Card className="rounded-sm shadow-none">
            <CardHeader className="space-y-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider">
                {effectiveFulfillment === 'PICKUP'
                  ? 'Contact & Pickup Details'
                  : 'Delivery Details'}
              </CardTitle>
              {storePickupEnabled && (
                <Tabs
                  value={effectiveFulfillment}
                  onValueChange={(val) => {
                    const next = val as DirectFulfillmentMethod;
                    setFulfillmentMethod(next);
                    setFieldErrors((prev) =>
                      next === 'PICKUP'
                        ? {
                            fullName: prev.fullName,
                            mobile: prev.mobile,
                            email: prev.email,
                            pickupDate: prev.pickupDate,
                          }
                        : {
                            fullName: prev.fullName,
                            mobile: prev.mobile,
                            email: prev.email,
                            street: prev.street,
                            barangay: prev.barangay,
                            city: prev.city,
                            province: prev.province,
                          }
                    );
                  }}
                >
                  <TabsList className="grid w-full grid-cols-2 rounded-sm h-11">
                    <TabsTrigger
                      value="DELIVERY"
                      className="rounded-sm text-xs min-h-[38px] gap-1.5"
                    >
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      <span>Delivery</span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="PICKUP"
                      className="rounded-sm text-xs min-h-[38px] gap-1.5"
                    >
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      <span>Store Pickup</span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="text-xs">
                    Full Name *
                  </Label>
                  <Input
                    id="fullName"
                    required
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? 'fullName-error' : undefined}
                    value={fullName}
                    onChange={(e) => handleFieldChange('fullName', e.target.value, setFullName)}
                    onBlur={() => handleFieldBlur('fullName', fullName)}
                    placeholder="Juan Dela Cruz"
                    className={cn(
                      'min-h-[44px] rounded-sm',
                      fieldErrors.fullName && 'border-destructive focus-visible:ring-destructive'
                    )}
                  />
                  {fieldErrors.fullName && (
                    <p id="fullName-error" role="alert" className="text-xs text-destructive">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mobile" className="text-xs">
                    Mobile Number *
                  </Label>
                  <Input
                    id="mobile"
                    type="tel"
                    required
                    aria-invalid={Boolean(fieldErrors.mobile)}
                    aria-describedby={fieldErrors.mobile ? 'mobile-error' : undefined}
                    value={mobile}
                    onChange={(e) => handleFieldChange('mobile', e.target.value, setMobile)}
                    onBlur={() => handleFieldBlur('mobile', mobile)}
                    placeholder="09171234567"
                    className={cn(
                      'min-h-[44px] rounded-sm',
                      fieldErrors.mobile && 'border-destructive focus-visible:ring-destructive'
                    )}
                  />
                  {fieldErrors.mobile && (
                    <p id="mobile-error" role="alert" className="text-xs text-destructive">
                      {fieldErrors.mobile}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs">
                  Email Address *
                </Label>
                <Input
                  id="email"
                  type="email"
                  required
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'email-error' : 'email-helper'}
                  value={email}
                  onChange={(e) => handleFieldChange('email', e.target.value, setEmail)}
                  onBlur={() => handleFieldBlur('email', email)}
                  placeholder="you@example.com"
                  className={cn(
                    'min-h-[44px] rounded-sm',
                    fieldErrors.email && 'border-destructive focus-visible:ring-destructive'
                  )}
                />
                {fieldErrors.email ? (
                  <p id="email-error" role="alert" className="text-xs text-destructive">
                    {fieldErrors.email}
                  </p>
                ) : (
                  <p id="email-helper" className="text-xs text-muted-foreground">
                    For order confirmation and updates.
                  </p>
                )}
              </div>

              {effectiveFulfillment === 'PICKUP' ? (
                <div className="space-y-4">
                  <div className="border-l-2 border-border pl-3.5 py-0.5 space-y-0.5">
                    <p className="text-xs font-semibold text-foreground">Store Pickup Location</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {pickupAddress || 'Pickup instructions will be sent once confirmed.'}
                    </p>
                  </div>

                  <PickupDateTimePicker
                    date={pickupDate}
                    onDateChange={(nextDate) => {
                      setPickupDate(nextDate);
                      if (fieldErrors.pickupDate) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          pickupDate: validateCheckoutField(
                            'pickupDate',
                            nextDate ? nextDate.toISOString() : ''
                          ),
                        }));
                      }
                    }}
                    error={fieldErrors.pickupDate}
                    maxDaysAhead={30}
                  />
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="street" className="text-xs">
                      Street / Unit / House No. *
                    </Label>
                    <Input
                      id="street"
                      required
                      aria-invalid={Boolean(fieldErrors.street)}
                      aria-describedby={fieldErrors.street ? 'street-error' : undefined}
                      value={street}
                      onChange={(e) => handleFieldChange('street', e.target.value, setStreet)}
                      onBlur={() => handleFieldBlur('street', street)}
                      placeholder="123 Ayala Ave, Unit 4B"
                      className={cn(
                        'min-h-[44px] rounded-sm',
                        fieldErrors.street && 'border-destructive focus-visible:ring-destructive'
                      )}
                    />
                    {fieldErrors.street && (
                      <p id="street-error" role="alert" className="text-xs text-destructive">
                        {fieldErrors.street}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="barangay" className="text-xs">
                        Barangay *
                      </Label>
                      <Input
                        id="barangay"
                        required
                        aria-invalid={Boolean(fieldErrors.barangay)}
                        aria-describedby={fieldErrors.barangay ? 'barangay-error' : undefined}
                        value={barangay}
                        onChange={(e) => handleFieldChange('barangay', e.target.value, setBarangay)}
                        onBlur={() => handleFieldBlur('barangay', barangay)}
                        placeholder="San Lorenzo"
                        className={cn(
                          'min-h-[44px] rounded-sm',
                          fieldErrors.barangay && 'border-destructive focus-visible:ring-destructive'
                        )}
                      />
                      {fieldErrors.barangay && (
                        <p id="barangay-error" role="alert" className="text-xs text-destructive">
                          {fieldErrors.barangay}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="city" className="text-xs">
                        City / Municipality *
                      </Label>
                      <Input
                        id="city"
                        required
                        aria-invalid={Boolean(fieldErrors.city)}
                        aria-describedby={fieldErrors.city ? 'city-error' : undefined}
                        value={city}
                        onChange={(e) => handleFieldChange('city', e.target.value, setCity)}
                        onBlur={() => handleFieldBlur('city', city)}
                        placeholder="Makati City"
                        className={cn(
                          'min-h-[44px] rounded-sm',
                          fieldErrors.city && 'border-destructive focus-visible:ring-destructive'
                        )}
                      />
                      {fieldErrors.city && (
                        <p id="city-error" role="alert" className="text-xs text-destructive">
                          {fieldErrors.city}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="province" className="text-xs">
                        Province / Metro *
                      </Label>
                      <Input
                        id="province"
                        required
                        aria-invalid={Boolean(fieldErrors.province)}
                        aria-describedby={fieldErrors.province ? 'province-error' : undefined}
                        value={province}
                        onChange={(e) => handleFieldChange('province', e.target.value, setProvince)}
                        onBlur={() => handleFieldBlur('province', province)}
                        placeholder="Metro Manila"
                        className={cn(
                          'min-h-[44px] rounded-sm',
                          fieldErrors.province && 'border-destructive focus-visible:ring-destructive'
                        )}
                      />
                      {fieldErrors.province && (
                        <p id="province-error" role="alert" className="text-xs text-destructive">
                          {fieldErrors.province}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="landmarks" className="text-xs">
                      Landmarks (Optional)
                    </Label>
                    <Input
                      id="landmarks"
                      value={landmarks}
                      onChange={(e) => setLandmarks(e.target.value)}
                      placeholder="Near Greenbelt / Lobby drop-off"
                      className="min-h-[44px] rounded-sm"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="orderNotes" className="text-xs">
                  Order Notes (Optional)
                </Label>
                <Textarea
                  id="orderNotes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    effectiveFulfillment === 'PICKUP'
                      ? 'Special instructions or person claiming the order...'
                      : 'Special instructions or preferred delivery window...'
                  }
                  rows={3}
                  className="rounded-sm text-xs"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-sm shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider">
                Preferred Payment Method
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DIRECT_PAYMENT_OPTIONS.map((option) => {
                  const isSelected = paymentMethod === option.value;
                  const displayLabel =
                    option.value === 'CASH'
                      ? effectiveFulfillment === 'PICKUP'
                        ? (option.pickupLabel ?? option.label)
                        : (option.deliveryLabel ?? option.label)
                      : option.label;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setPaymentMethod(option.value)}
                      aria-pressed={isSelected}
                      className={cn(
                        'px-2.5 py-2 rounded-sm border text-left transition-colors min-h-[44px] flex items-center gap-2.5',
                        isSelected
                          ? 'border-foreground bg-secondary/60'
                          : 'border-border hover:border-foreground/50'
                      )}
                    >
                      <PaymentMethodIcon
                        method={option.value}
                        fulfillmentMethod={effectiveFulfillment}
                        size="md"
                      />
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-semibold text-foreground">{displayLabel}</p>
                        <p className="text-[11px] text-muted-foreground">{option.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="lg:col-span-5">
          <Card className="rounded-sm shadow-none lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle className="text-sm font-semibold uppercase tracking-wider">
                Order Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-4">
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.variantSku ?? 'default'}`}
                    className="flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-16 bg-secondary overflow-hidden flex-shrink-0">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-foreground">{item.name}</p>
                        {(item.size || item.color) && (
                          <p className="text-xs text-muted-foreground">
                            {[item.size, item.color].filter(Boolean).join(' / ')}
                          </p>
                        )}
                        <div className="inline-flex items-center border border-border">
                          <button
                            type="button"
                            aria-label="Decrease"
                            onClick={() =>
                              updateQuantity(item.productId, item.variantSku, item.quantity - 1)
                            }
                            className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center text-xs">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase"
                            disabled={item.quantity >= item.maxAvailable}
                            onClick={() =>
                              updateQuantity(item.productId, item.variantSku, item.quantity + 1)
                            }
                            className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="text-xs font-medium">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeItem(item.productId, item.variantSku)}
                        className="text-muted-foreground hover:text-destructive p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <Separator />

              <div className="flex justify-between text-sm font-bold text-foreground">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>

              <TurnstileWidget
                ref={turnstileRef}
                action="checkout"
                onTokenChange={setTurnstileToken}
              />

              <Button
                type="submit"
                disabled={submitting || (isTurnstileRequired && !turnstileToken)}
                className="w-full min-h-[48px] rounded-sm text-xs font-semibold uppercase tracking-wider"
              >
                {submitting ? 'Placing Order...' : 'Place Order'}
              </Button>
              <p className="text-xs text-muted-foreground text-center leading-relaxed">
                By submitting your order, you agree to our{' '}
                <Link to="/terms" className="underline underline-offset-4 hover:text-foreground">
                  Terms &amp; Conditions
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">
                  Privacy Policy
                </Link>
                .
              </p>
            </CardContent>
          </Card>
        </aside>
      </form>
    </div>
  );
}
