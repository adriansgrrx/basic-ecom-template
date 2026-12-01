import type { TierComparisonRow } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { ArrowUpRight, Check, Minus } from 'lucide-react';
import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

function buildInquiryHref(planName: string, inquiryUrl?: string): string | undefined {
  const baseUrl = inquiryUrl || storeConfig.meta.socialLinks.messenger;
  if (!baseUrl) return undefined;
  const separator = baseUrl.includes('?') ? '&' : '?';
  const message = encodeURIComponent(`Hi! I'd like to inquire about the ${planName} plan.`);
  return `${baseUrl}${separator}text=${message}`;
}

function groupComparisonRows(rows: TierComparisonRow[]): [string, TierComparisonRow[]][] {
  const groups = new Map<string, TierComparisonRow[]>();
  for (const row of rows) {
    const existing = groups.get(row.category) ?? [];
    existing.push(row);
    groups.set(row.category, existing);
  }
  return Array.from(groups.entries());
}

function ComparisonCell({ value }: { value: string | boolean }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center justify-center text-foreground" aria-label="Included">
        <Check className="w-4 h-4 stroke-[2]" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-flex items-center justify-center text-muted-foreground/45" aria-label="Not included">
        <Minus className="w-4 h-4" />
      </span>
    );
  }
  return <span className="text-sm text-foreground leading-relaxed">{value}</span>;
}

function InclusionsList({ inclusions }: { inclusions: string[] }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-foreground mb-2.5">
        Inclusions
      </p>
      <ul className="space-y-2.5">
        {inclusions.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-sm text-foreground leading-relaxed">
            <Check className="w-4 h-4 mt-1 shrink-0 text-foreground stroke-[2]" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlansPage() {
  const showcase = storeConfig.tierShowcase;
  if (!showcase) return null;

  const currentTier = storeConfig.tier;
  const groupedComparison = groupComparisonRows(showcase.comparisonRows);

  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-border bg-muted/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 md:py-16 text-center">
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground leading-tight">
            {showcase.pageHeadline}
          </h1>
          <p className="mt-4 max-w-2xl mx-auto text-sm text-muted-foreground leading-relaxed">
            {showcase.pageSubheadline}
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {showcase.plans.map((plan) => {
            const isCurrentTier = plan.id === currentTier;
            const isFeatured = Boolean(plan.highlighted || isCurrentTier);
            const demoUrl = !isCurrentTier ? plan.demoUrl?.trim() : undefined;
            const priceLabel = plan.priceYearly || plan.priceMonthly;
            const billingNote = plan.billingNoteYearly || plan.billingNoteMonthly;
            const inquiryHref = buildInquiryHref(plan.name, showcase.inquiryUrl);

            return (
              <Card
                key={plan.id}
                role={demoUrl ? 'link' : undefined}
                tabIndex={demoUrl ? 0 : undefined}
                aria-label={demoUrl ? `View ${plan.name} live demo` : undefined}
                onClick={
                  demoUrl
                    ? (e) => {
                        if ((e.target as HTMLElement).closest('a, button')) return;
                        window.location.href = demoUrl;
                      }
                    : undefined
                }
                onKeyDown={
                  demoUrl
                    ? (e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          window.location.href = demoUrl;
                        }
                      }
                    : undefined
                }
                className={`flex flex-col rounded-sm shadow-none ${
                  isFeatured ? 'border-foreground' : 'border-border'
                } ${
                  demoUrl
                    ? 'cursor-pointer transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'
                    : ''
                }`}
              >
                <CardHeader className="p-6 pb-6 space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="text-2xl font-semibold tracking-tight text-foreground leading-tight">
                        {plan.name}
                      </h2>
                      {isCurrentTier ? (
                        <Badge variant="default" className="text-xs font-medium px-2.5 py-0.5 shrink-0">
                          Current Demo
                        </Badge>
                      ) : demoUrl ? (
                        <Badge
                          variant="outline"
                          className="text-xs font-medium px-2.5 py-0.5 shrink-0 inline-flex items-center gap-1"
                        >
                          Live Demo
                          <ArrowUpRight className="w-3 h-3" />
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{plan.tagline}</p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-lg font-medium tracking-tight text-foreground leading-snug">
                      {priceLabel}
                    </p>
                    {plan.downPaymentNote && (
                      <p className="text-sm font-medium text-foreground leading-relaxed">
                        {plan.downPaymentNote}
                      </p>
                    )}
                    <p className="text-sm text-muted-foreground leading-relaxed">{billingNote}</p>
                  </div>

                  <div className="pt-1 space-y-2.5">
                    {inquiryHref ? (
                      <Button
                        asChild
                        variant={isFeatured ? 'default' : 'outline'}
                        className="w-full min-h-[44px] text-xs uppercase tracking-wider font-semibold"
                      >
                        <a href={inquiryHref} target="_blank" rel="noopener noreferrer">
                          {plan.ctaLabel}
                        </a>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant={isFeatured ? 'default' : 'outline'}
                        className="w-full min-h-[44px] text-xs uppercase tracking-wider font-semibold"
                      >
                        {plan.ctaLabel}
                      </Button>
                    )}
                    {plan.finePrint && (
                      <p className="text-sm text-muted-foreground text-center leading-relaxed">
                        {plan.finePrint}
                      </p>
                    )}
                  </div>
                </CardHeader>

                <Separator />

                <CardContent className="p-6 pt-6 flex-1">
                  {plan.inheritsLabel && (
                    <p className="text-xs font-semibold uppercase tracking-wider text-foreground mb-3.5">
                      {plan.inheritsLabel}
                    </p>
                  )}

                  {plan.inclusions && plan.inclusions.length > 0 && (
                    <div className="pb-6 mb-6 border-b border-border">
                      <InclusionsList inclusions={plan.inclusions} />
                    </div>
                  )}

                  <ul className="space-y-3">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-foreground leading-relaxed">
                        <Check className="w-4 h-4 mt-1 shrink-0 text-foreground stroke-[2]" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {plan.adminHighlights && plan.adminHighlights.items.length > 0 && (
                    <div className="mt-6 pt-6 border-t border-border">
                      <p className="text-xs font-semibold uppercase tracking-wider text-foreground mb-3.5">
                        {plan.adminHighlights.title}
                      </p>
                      <ul className="space-y-3">
                        {plan.adminHighlights.items.map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-sm text-foreground leading-relaxed">
                            <Check className="w-4 h-4 mt-1 shrink-0 text-foreground stroke-[2]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {showcase.fitGuide.length > 0 && (
        <section className="border-t border-border bg-muted/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 md:py-16">
            <div className="max-w-2xl mb-8 space-y-2">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                Which plan fits your business?
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                All plans share the same storefront foundation, so upgrading requires no redesign.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {showcase.fitGuide.map((item) => (
                <div
                  key={item.tierId}
                  className="bg-background border border-border p-6 space-y-2.5"
                >
                  <h3 className="text-sm font-semibold text-foreground leading-snug">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {groupedComparison.length > 0 && (
        <section className="border-t border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 md:py-16">
            <div className="mb-8">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                Side-by-side comparison
              </h2>
            </div>

            <div className="overflow-x-auto border border-border">
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="py-4 px-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground w-[46%]">
                      Feature
                    </th>
                    {showcase.plans.map((plan) => (
                      <th
                        key={plan.id}
                        className={`py-4 px-4 text-xs font-semibold uppercase tracking-wider text-center text-foreground w-[18%] ${
                          plan.highlighted ? 'bg-secondary/40' : ''
                        }`}
                      >
                        {plan.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {groupedComparison.map(([category, rows]) => (
                    <Fragment key={category}>
                      <tr className="border-b border-border bg-muted/25">
                        <td
                          colSpan={showcase.plans.length + 1}
                          className="py-3 px-5 text-xs font-semibold uppercase tracking-wider text-foreground"
                        >
                          {category}
                        </td>
                      </tr>
                      {rows.map((row) => (
                        <tr key={row.label} className="border-b border-border last:border-b-0">
                          <td className="py-4 px-5 text-sm text-foreground leading-relaxed">
                            {row.label}
                          </td>
                          <td className="py-4 px-4 text-center">
                            <ComparisonCell value={row.basic} />
                          </td>
                          <td className="py-4 px-4 text-center bg-secondary/20">
                            <ComparisonCell value={row.growth} />
                          </td>
                          <td className="py-4 px-4 text-center">
                            <ComparisonCell value={row.scale} />
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {showcase.termsNotes.length > 0 && (
        <section className="border-t border-border bg-muted/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 md:py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                Terms &amp; notes
              </h2>
              <Button asChild variant="outline" className="min-h-[44px] self-start sm:self-auto">
                <Link to="/products">Back to Store</Link>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {showcase.termsNotes.map((note) => (
                <div key={note.title} className="bg-background border border-border p-6 space-y-2.5">
                  <h3 className="text-sm font-semibold text-foreground leading-snug">{note.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{note.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
