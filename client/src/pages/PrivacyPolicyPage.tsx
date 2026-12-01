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

export function PrivacyPolicyPage() {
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
              <BreadcrumbPage>Privacy Policy</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <header className="space-y-3 mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Legal &amp; Data Privacy
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          Privacy Policy
        </h1>
        <p className="text-xs text-muted-foreground">
          In compliance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).
        </p>
      </header>

      <Separator className="mb-8" />

      <div className="max-w-3xl space-y-8 text-sm text-muted-foreground leading-relaxed">
        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            1. Information We Collect
          </h2>
          <p>
            {usesDirectCheckout
              ? `When you submit a direct order or subscribe to updates on ${brandName}, we collect only the personal information necessary to process and fulfill your request:`
              : `When you send an order inquiry via Messenger or Viber, or subscribe to updates on ${brandName}, we collect only the personal information you share to process and fulfill your order:`}
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Contact details: full name, Philippine mobile number, and email address.</li>
            <li>
              Delivery details: street address, barangay, city/municipality, province, landmarks,
              and optional delivery notes.
            </li>
            <li>Order details: selected items, sizes, colors, quantities, and order status.</li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            2. How We Use Your Information
          </h2>
          <p>We use the information you provide strictly to:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              {usesDirectCheckout
                ? 'Reserve inventory and confirm your direct order via SMS, email, or Messenger/Viber.'
                : 'Respond to your product inquiries and confirm availability and shipping via Messenger, Viber, or SMS.'}
            </li>
            <li>Coordinate nationwide Philippine shipping and delivery with our courier partners.</li>
            <li>Provide customer support, order status updates, and handle size exchanges.</li>
          </ul>
          <p>
            We do not sell, rent, or trade your personal information to third parties for marketing
            purposes.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            3. Browser Storage &amp; Cookies
          </h2>
          <p>
            {usesDirectCheckout
              ? `${brandName} uses essential browser storage to keep items in your shopping bag and remember your cookie preferences between visits.`
              : `${brandName} uses essential browser storage to remember your cookie preferences between visits.`}{' '}
            If you accept optional analytics cookies via our cookie banner, we may collect anonymized
            usage metrics to improve store performance and shopping experience. You can clear
            cookies or browser storage at any time from your browser settings.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            4. Data Retention &amp; Security
          </h2>
          <p>
            We retain order records only for as long as needed to fulfill deliveries, process
            exchanges, and satisfy applicable accounting or legal obligations. Reasonable
            administrative and technical safeguards are in place to protect your personal data from
            unauthorized access or disclosure.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            5. Your Rights Under RA 10173
          </h2>
          <p>
            You have the right to access, correct, or request the deletion of your personal
            information held by {brandName}, subject to legal retention requirements. To exercise
            these rights, contact us using the details below.
          </p>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-base font-semibold text-foreground tracking-tight">
            6. Contact Us
          </h2>
          <p>If you have questions about this Privacy Policy or your personal data, reach us at:</p>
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
