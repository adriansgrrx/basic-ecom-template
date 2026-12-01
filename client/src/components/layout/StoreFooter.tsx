import { storeConfig } from '@tenant/store.config';
import { Link } from 'react-router-dom';
import { useStoreContentStore } from '@/store/useStoreContentStore';

export function StoreFooter() {
  const { meta, footer } = storeConfig;
  const { content } = useStoreContentStore();
  const collections = content.collections ?? storeConfig.collections;
  const brandName = content.brandName || meta.brandName;
  const brandDescription = content.brandDescription || meta.description;
  const supportEmail = content.supportEmail || meta.supportEmail;
  const supportPhone = content.supportPhone ?? meta.supportPhone ?? '';
  const businessAddress =
    content.businessAddress !== undefined
      ? content.businessAddress
      : (meta.businessAddress ?? '');
  const socialLinks = content.socialLinks ?? meta.socialLinks;
  const footerLogoUrl = content.brandLogoDarkUrl?.trim() || content.brandLogoUrl?.trim() || '';
  const dynamicShopLinks = [
    { label: 'All Products', href: '/products' },
    ...collections.map((c) => ({ label: c.title, href: `/collections/${c.slug}` })),
  ];
  const exploreLinks =
    storeConfig.features.enableTierShowcase && storeConfig.tierShowcase
      ? [...footer.aboutLinks, { label: 'Store Plans', href: '/plans' }]
      : footer.aboutLinks;
  const socialEntries = [
    { label: 'Messenger', url: socialLinks.messenger },
    { label: 'Facebook', url: socialLinks.facebook },
    { label: 'Instagram', url: socialLinks.instagram },
    { label: 'TikTok', url: socialLinks.tiktok },
    { label: 'YouTube', url: socialLinks.youtube },
    { label: 'Viber', url: socialLinks.viber },
  ].filter((entry): entry is { label: string; url: string } => Boolean(entry.url?.trim()));

  return (
    <footer
      className="text-xs border-t border-white/10"
      style={{
        backgroundColor: 'var(--footer-bg)',
        color: 'var(--footer-fg)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-16">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10">
          <div className="md:col-span-2 space-y-4">
            {footerLogoUrl ? (
              <img
                src={footerLogoUrl}
                alt={brandName}
                className="h-8 w-auto max-w-[170px] object-contain"
              />
            ) : (
              <span className="text-sm font-bold tracking-[0.2em] text-white uppercase block">
                {brandName}
              </span>
            )}
            <p className="text-xs leading-relaxed max-w-xs opacity-80">
              {brandDescription}
            </p>
            <p className="pt-2 text-xs text-white/90">Philippines ({meta.currencyCode})</p>
          </div>

          <div>
            <h4 className="text-white text-xs font-semibold uppercase tracking-wider mb-4">
              Shop
            </h4>
            <ul className="space-y-2.5">
              {dynamicShopLinks.map((link) => (
                <li key={link.label}>
                  <Link to={link.href} className="hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white text-xs font-semibold uppercase tracking-wider mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5">
              {exploreLinks.map((link) => (
                <li key={link.label}>
                  <Link to={link.href} className="hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-white text-xs font-semibold uppercase tracking-wider mb-4">
              Support
            </h4>
            <a
              href={`mailto:${supportEmail}`}
              className="text-white/90 hover:text-white transition-colors block"
            >
              {supportEmail}
            </a>
            {supportPhone && <p className="mt-1 opacity-80">{supportPhone}</p>}
            {businessAddress && (
              <p className="mt-4 leading-relaxed opacity-80">{businessAddress}</p>
            )}
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-6 text-xs">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-2">
            <span>
              © {new Date().getFullYear()} {brandName}. All rights reserved.
            </span>
            <Link to="/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              Terms &amp; Conditions
            </Link>
            {storeConfig.features.useDatabaseCMS && (
              <Link
                to="/admin"
                className="opacity-70 hover:opacity-100 hover:text-white transition-all"
              >
                Merchant Login
              </Link>
            )}
          </div>

          {socialEntries.length > 0 && (
            <div className="flex items-center flex-wrap gap-5">
              {socialEntries.map((social) => (
                <a
                  key={social.label}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  {social.label}
                </a>
              ))}
            </div>
          )}

          <div className="text-white/70 font-medium tracking-wide">Nationwide PH Delivery</div>
        </div>
      </div>
    </footer>
  );
}
