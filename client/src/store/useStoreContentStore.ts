import type { StoreContentDTO } from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { create } from 'zustand';

interface StoreContentState {
  content: StoreContentDTO;
  loaded: boolean;
  fetchContent: () => Promise<void>;
}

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

function syncDocumentMeta(content: StoreContentDTO): void {
  if (typeof document === 'undefined') return;
  document.title = content.brandName || storeConfig.meta.brandName;
}

syncDocumentMeta(DEFAULT_CONTENT);

export const useStoreContentStore = create<StoreContentState>((set) => ({
  content: DEFAULT_CONTENT,
  loaded: true,
  fetchContent: async () => {
    set({ content: DEFAULT_CONTENT, loaded: true });
  },
}));
