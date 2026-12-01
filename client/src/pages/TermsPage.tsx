import { storeConfig } from '@tenant/store.config';
import { Link } from 'react-router-dom';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function TermsPage() {
  const { content } = useStoreContentStore();
  const usesDirectCheckout = storeConfig.features.checkoutMode === 'direct_order_form';
  const brandName = content.brandName || storeConfig.meta.brandName;
  const supportEmail = content.supportEmail || storeConfig.meta.supportEmail;
  const supportPhone = content.supportPhone ?? storeConfig.meta.supportPhone ?? '';
  const businessAddress =
    content.businessAddress !== undefined
      ? content.businessAddress
      : (storeConfig.meta.businessAddress ?? '');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10 sm:py-16 pb-24">
      <div className="mb-6">
        <Breadcrumb>
          <BreadcrumbList className="text-xs">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/">Home</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Terms &amp; Conditions</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <header className="space-y-3 mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Store Policies
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          Terms &amp; Conditions
        </h1>
        <p className="text-xs text-muted-foreground">
          Please read these terms carefully before submitting an order with {brandName}.
        </p>
      </header>

      <Separator className="mb-8" />

      <div className="max-w-3xl space-y-8 text-sm text-muted-foreground leading-relaxed">
        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            {usesDirectCheckout
              ? '1. Direct Ordering & Stock Reservation'
              : '1. Order Inquiries & Confirmation'}
          </h2>
          <p>
            {usesDirectCheckout
              ? `Submitting a direct order on ${brandName} generates an Order Number and temporarily reserves your selected items. Orders are not finalized until our team verifies your delivery details and confirms your order via SMS, email, or Messenger/Viber.`
              : `Orders on ${brandName} are initiated through our Messenger or Viber inquiry buttons with your selected product details. Orders are finalized once our team confirms item availability, delivery details, and total amount with you directly.`}
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            2. Pricing &amp; Availability
          </h2>
          <p>
            All prices are listed in Philippine Pesos ({storeConfig.meta.currencyCode}).{' '}
            {usesDirectCheckout
              ? 'While we maintain live inventory counts, we reserve the right to cancel or adjust orders in the event of stock discrepancies, pricing errors, or unverified delivery information.'
              : 'Product availability is confirmed directly during your Messenger or Viber inquiry, and we reserve the right to update prices or cancel orders in the event of stock discrepancies, pricing errors, or unverified delivery information.'}
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            3. Shipping &amp; Delivery Timelines
          </h2>
          <p>
            Estimated delivery lead times after order confirmation are 1–3 business days within
            Metro Manila, 3–5 business days for Provincial Luzon, and 4–7 business days for Visayas
            and Mindanao. Delivery timelines are estimates and may vary due to weather or courier
            conditions.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            4. Cancellations &amp; Size Exchanges
          </h2>
          <p>
            {usesDirectCheckout
              ? 'You may request an order cancellation prior to dispatch by contacting us with your Order Number.'
              : 'You may request an order cancellation prior to dispatch by messaging us on Messenger or Viber with your order details.'}{' '}
            Unworn items in original condition with tags intact may be exchanged for another size
            within 7 days of delivery, subject to available stock.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            5. Customer Responsibilities
          </h2>
          <p>
            Please ensure your mobile number, email address, and complete Philippine shipping
            address (including barangay and landmarks) are accurate. {brandName} is not responsible
            for delivery delays caused by incomplete or unreachable contact details.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            6. Contact Information
          </h2>
          <p>For order inquiries, cancellations, or exchange requests, please contact us:</p>
          <div className="rounded-sm border border-border bg-muted/40 p-4 space-y-1 text-xs text-foreground">
            <p className="font-semibold">{brandName}</p>
            <p>
              Email:{' '}
              <a href={`mailto:${supportEmail}`} className="underline underline-offset-4">
                {supportEmail}
              </a>
            </p>
            {supportPhone && <p>Phone / Viber: {supportPhone}</p>}
            {businessAddress && <p>Address: {businessAddress}</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
