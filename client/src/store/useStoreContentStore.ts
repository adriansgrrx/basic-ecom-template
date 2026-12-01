import type { StoreContentDTO } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { create } from 'zustand';
import { apiRequest } from '@/lib/api';

interface StoreContentState {
  content: StoreContentDTO;
  loaded: boolean;
  hasCachedContent: boolean;
  fetchContent: () => Promise<void>;
  setContent: (next: StoreContentDTO) => void;
}

const CMS_CACHE_KEY = 'storefront_cms_content_v1';

const DEFAULT_CONTENT: StoreContentDTO = {
  brandName: storeConfig.meta.brandName,
  brandTagline: storeConfig.meta.tagline,
  brandDescription: storeConfig.meta.description,
  brandLogoUrl: '',
  brandLogoDarkUrl: '',
  faviconUrl: '',
  supportEmail: storeConfig.meta.supportEmail,
  supportPhone: storeConfig.meta.supportPhone ?? '',
  businessAddress: storeConfig.meta.businessAddress ?? '',
  socialLinks: { ...storeConfig.meta.socialLinks },
  ...storeConfig.sections,
  collections: storeConfig.collections,
  navigation: storeConfig.navigation,
};

function readCachedContent(): StoreContentDTO | null {
  if (!storeConfig.features.useDatabaseCMS || typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(CMS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreContentDTO;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeContent(parsed);
  } catch {
    return null;
  }
}

function writeCachedContent(content: StoreContentDTO): void {
  if (!storeConfig.features.useDatabaseCMS || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(CMS_CACHE_KEY, JSON.stringify(content));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function normalizeContent(data: StoreContentDTO): StoreContentDTO {
  const brandName = data.brandName?.trim() || storeConfig.meta.brandName;
  const brandTagline = data.brandTagline?.trim() || storeConfig.meta.tagline;
  return {
    ...DEFAULT_CONTENT,
    ...data,
    brandName,
    brandTagline,
    brandDescription: data.brandDescription?.trim() || storeConfig.meta.description,
    brandLogoUrl: data.brandLogoUrl?.trim() ?? '',
    brandLogoDarkUrl: data.brandLogoDarkUrl?.trim() ?? '',
    faviconUrl: data.faviconUrl?.trim() ?? '',
    supportEmail: data.supportEmail?.trim() || storeConfig.meta.supportEmail,
    supportPhone: data.supportPhone !== undefined ? data.supportPhone.trim() : (storeConfig.meta.supportPhone ?? ''),
    businessAddress: data.businessAddress !== undefined ? data.businessAddress.trim() : (storeConfig.meta.businessAddress ?? ''),
    socialLinks: data.socialLinks
      ? {
          messenger: data.socialLinks.messenger?.trim() ?? '',
          viber: data.socialLinks.viber?.trim() ?? '',
          instagram: data.socialLinks.instagram?.trim() ?? '',
          facebook: data.socialLinks.facebook?.trim() ?? '',
          tiktok: data.socialLinks.tiktok?.trim() ?? '',
          youtube: data.socialLinks.youtube?.trim() ?? '',
        }
      : { ...storeConfig.meta.socialLinks },
    collections: data.collections ?? storeConfig.collections,
    navigation: data.navigation ?? storeConfig.navigation,
  };
}

function syncDocumentMeta(content: StoreContentDTO): void {
  if (typeof document === 'undefined') return;

  document.title = content.brandName || storeConfig.meta.brandName;

  const iconUrl = content.faviconUrl?.trim() || content.brandLogoUrl?.trim() || '';
  if (!iconUrl) return;

  const upsertIconLink = (rel: string) => {
    let link = document.querySelector<HTMLLinkElement>(`link[rel='${rel}'][data-cms-icon='true']`);
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      link.dataset.cmsIcon = 'true';
      document.head.appendChild(link);
    }
    link.href = iconUrl;
  };

  upsertIconLink('icon');
  upsertIconLink('apple-touch-icon');
}

const initialCachedContent = readCachedContent();
if (initialCachedContent) {
  syncDocumentMeta(initialCachedContent);
}

export const useStoreContentStore = create<StoreContentState>((set, get) => ({
  content: initialCachedContent ?? DEFAULT_CONTENT,
  loaded: !storeConfig.features.useDatabaseCMS,
  hasCachedContent: Boolean(initialCachedContent),
  fetchContent: async () => {
    if (!storeConfig.features.useDatabaseCMS) {
      set({ content: DEFAULT_CONTENT, loaded: true, hasCachedContent: false });
      return;
    }
    if (get().loaded) return;
    try {
      const data = await apiRequest<StoreContentDTO>('/content');
      const normalized = normalizeContent(data);
      writeCachedContent(normalized);
      syncDocumentMeta(normalized);
      set({ content: normalized, loaded: true, hasCachedContent: true });
    } catch {
      set((state) => ({
        content: state.hasCachedContent ? state.content : DEFAULT_CONTENT,
        loaded: true,
      }));
    }
  },
  setContent: (next) => {
    const normalized = normalizeContent(next);
    writeCachedContent(normalized);
    syncDocumentMeta(normalized);
    set({ content: normalized, loaded: true, hasCachedContent: true });
  },
}));
