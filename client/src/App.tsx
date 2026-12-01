import { storeConfig } from '@tenant/store.config';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { StoreLayout } from '@/components/layout/StoreLayout';
import { MotionProvider } from '@/components/motion/MotionPrimitives';
import { Toaster } from '@/components/ui/sonner';
import { AdminPage } from '@/pages/AdminPage';
import { AllProductsPage } from '@/pages/AllProductsPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { CollectionPage } from '@/pages/CollectionPage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PlansPage } from '@/pages/PlansPage';
import { PrivacyPolicyPage } from '@/pages/PrivacyPolicyPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { TermsPage } from '@/pages/TermsPage';

export function App() {
  const showTierShowcase = Boolean(
    storeConfig.features.enableTierShowcase && storeConfig.tierShowcase
  );
  const usesDirectCheckout = storeConfig.features.checkoutMode === 'direct_order_form';
  const usesDatabaseCMS = storeConfig.features.useDatabaseCMS;

  return (
    <MotionProvider>
      <BrowserRouter>
        <StoreLayout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/products" element={<AllProductsPage />} />
            <Route path="/products/:slug" element={<ProductDetailPage />} />
            <Route path="/collections/:slug" element={<CollectionPage />} />
            {usesDirectCheckout && <Route path="/checkout" element={<CheckoutPage />} />}
            {showTierShowcase && <Route path="/plans" element={<PlansPage />} />}
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            {usesDatabaseCMS && <Route path="/admin" element={<AdminPage />} />}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </StoreLayout>
        <Toaster position="bottom-right" />
      </BrowserRouter>
    </MotionProvider>
  );
}

export default App;
