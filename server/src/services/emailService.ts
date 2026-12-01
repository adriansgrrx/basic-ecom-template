import type { OrderDTO, OrderStatus } from '../../../shared/types';
import { storeConfig } from '../../../tenant/store.config';
import { env } from '../config/env';
import { StoreContentModel } from '../models/StoreContent';
import {
  buildCustomerOrderReceivedEmail,
  buildCustomerOrderStatusEmail,
  buildCustomerPhysicalReceiptEmail,
  buildMerchantNewOrderEmail,
  type EmailBrandContext,
} from './emailTemplates';

export type EmailProvider = 'resend' | 'console' | 'unconfigured';

export function isResendConfigured(): boolean {
  return Boolean(env.resendApiKey.trim());
}

export function getEmailProviderStatus(): {
  provider: EmailProvider;
  from: string;
  merchantRecipient: string;
} {
  const from = env.emailFrom.trim() || `${storeConfig.meta.brandName} <onboarding@resend.dev>`;
  const merchantRecipient =
    env.merchantOrderEmail.trim() || storeConfig.meta.supportEmail;

  if (isResendConfigured()) {
    return { provider: 'resend', from, merchantRecipient };
  }
  if (env.nodeEnv !== 'production') {
    return { provider: 'console', from, merchantRecipient };
  }
  return { provider: 'unconfigured', from, merchantRecipient };
}

async function resolveBrandContext(): Promise<EmailBrandContext> {
  try {
    const content = await StoreContentModel.findOne({ key: 'default' }).lean();
    return {
      brandName: content?.brandName?.trim() || storeConfig.meta.brandName,
      brandLogoUrl: content?.brandLogoUrl?.trim() || undefined,
      supportEmail: content?.supportEmail?.trim() || storeConfig.meta.supportEmail,
      businessAddress: content?.businessAddress?.trim() || storeConfig.meta.businessAddress,
      currencySymbol: storeConfig.meta.currencySymbol,
    };
  } catch {
    return {
      brandName: storeConfig.meta.brandName,
      supportEmail: storeConfig.meta.supportEmail,
      businessAddress: storeConfig.meta.businessAddress,
      currencySymbol: storeConfig.meta.currencySymbol,
    };
  }
}

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  fromName?: string;
}

export async function sendEmail(params: SendEmailParams): Promise<{ id?: string; provider: EmailProvider }> {
  const status = getEmailProviderStatus();
  const fromAddress =
    env.emailFrom.trim() || `${params.fromName || storeConfig.meta.brandName} <onboarding@resend.dev>`;

  if (status.provider === 'resend') {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
    });

    const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) {
      throw new Error(data.message || `Resend API error (${response.status})`);
    }

    return { id: data.id, provider: 'resend' };
  }

  if (status.provider === 'console') {
    console.log(
      `[EMAIL DEV FALLBACK] To: ${params.to} | Subject: ${params.subject}\n${params.text}\n---`
    );
    return { provider: 'console' };
  }

  console.warn(`[EMAIL SKIPPED] Resend is not configured (To: ${params.to}, Subject: ${params.subject})`);
  return { provider: 'unconfigured' };
}

export async function sendNewOrderNotifications(order: OrderDTO): Promise<void> {
  try {
    const brand = await resolveBrandContext();
    const tasks: Promise<unknown>[] = [];

    const merchantTo = env.merchantOrderEmail.trim() || storeConfig.meta.supportEmail;
    if (merchantTo) {
      const merchantEmail = buildMerchantNewOrderEmail(order, brand);
      tasks.push(
        sendEmail({
          to: merchantTo,
          subject: merchantEmail.subject,
          html: merchantEmail.html,
          text: merchantEmail.text,
          replyTo: order.customer.email || undefined,
          fromName: brand.brandName,
        })
      );
    }

    if (order.customer.email?.trim()) {
      const customerEmail = buildCustomerOrderReceivedEmail(order, brand);
      tasks.push(
        sendEmail({
          to: order.customer.email.trim(),
          subject: customerEmail.subject,
          html: customerEmail.html,
          text: customerEmail.text,
          replyTo: brand.supportEmail,
          fromName: brand.brandName,
        })
      );
    }

    const results = await Promise.allSettled(tasks);
    for (const result of results) {
      if (result.status === 'rejected') {
        console.error('[EMAIL ERROR] New order notification failed:', result.reason);
      }
    }
  } catch (err) {
    console.error('[EMAIL ERROR] Unexpected error sending new order emails:', err);
  }
}

export async function sendPhysicalOrderReceiptEmail(order: OrderDTO): Promise<void> {
  try {
    const recipient = order.customer.email?.trim();
    if (!recipient) return;

    const brand = await resolveBrandContext();
    const email = buildCustomerPhysicalReceiptEmail(order, brand);

    await sendEmail({
      to: recipient,
      subject: email.subject,
      html: email.html,
      text: email.text,
      replyTo: brand.supportEmail,
      fromName: brand.brandName,
    });
  } catch (err) {
    console.error('[EMAIL ERROR] Physical order receipt email failed:', err);
  }
}

export async function sendOrderStatusNotification(
  order: OrderDTO,
  status: OrderStatus,
  note?: string
): Promise<void> {
  try {
    const recipient = order.customer.email?.trim();
    if (!recipient) return;

    const brand = await resolveBrandContext();
    const email = buildCustomerOrderStatusEmail(order, status, brand, note);
    if (!email) return;

    await sendEmail({
      to: recipient,
      subject: email.subject,
      html: email.html,
      text: email.text,
      replyTo: brand.supportEmail,
      fromName: brand.brandName,
    });
  } catch (err) {
    console.error(`[EMAIL ERROR] Order status (${status}) notification failed:`, err);
  }
}
