import type {
  CollectionTile,
  NavItem,
  OrderDTO,
  OrderStatus,
  Product,
  StoreContentDTO,
} from '@shared/types';
import { storeConfig } from '@tenant/store.config';
import { ArrowDown, ArrowUp, LogOut, Mail, Minus, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AdminInventorySection } from '@/components/admin/AdminInventorySection';
import { AdminOrdersSection } from '@/components/admin/AdminOrdersSection';
import { CategoryCombobox } from '@/components/admin/CategoryCombobox';
import { ImageUploadField } from '@/components/admin/ImageUploadField';
import { OrderDetailDialog } from '@/components/admin/OrderDetailDialog';
import { PhysicalOrderDialog } from '@/components/admin/PhysicalOrderDialog';
import { ProductImagesField } from '@/components/admin/ProductImagesField';
import { TabPanelTransition } from '@/components/motion/MotionPrimitives';
import {
  isTurnstileRequired,
  TurnstileWidget,
  type TurnstileWidgetHandle,
} from '@/components/security/TurnstileWidget';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api';
import { type AdminSession, useAdminSessionStore } from '@/store/useAdminSessionStore';
import { useStoreContentStore } from '@/store/useStoreContentStore';

interface UploadStatusInfo {
  provider: 'cloudinary' | 'local' | 'unconfigured';
  maxFileSizeMb: number;
  heroMaxFileSizeMb?: number;
}

interface EmailStatusInfo {
  provider: 'resend' | 'console' | 'unconfigured';
  from: string;
  merchantRecipient: string;
}

const EMPTY_PRODUCT_FORM = {
  slug: '',
  name: '',
  description: '',
  price: '990',
  category: '',
  collectionSlug: storeConfig.collections[0]?.slug ?? 'yourbrand-core',
  collectionName: storeConfig.collections[0]?.title ?? 'YourBrand Core',
  images: [] as string[],
  colorsText: 'Black, Sand',
  sizesText: 'S, M, L, XL',
  stockCount: '10',
  lowStockThreshold: '5',
  isFeatured: false,
  isActive: true,
};

function moveArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (toIndex < 0 || toIndex >= items.length || fromIndex === toIndex) return items;
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function AdminPage() {
  const { content, setContent } = useStoreContentStore();
  const {
    session,
    authChecked,
    checkSession,
    setSession,
    logout: logoutAdmin,
  } = useAdminSessionStore();

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginTurnstileToken, setLoginTurnstileToken] = useState<string | null>(null);
  const loginTurnstileRef = useRef<TurnstileWidgetHandle>(null);

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);
  const [updatingOrderStatus, setUpdatingOrderStatus] = useState<OrderStatus | null>(null);
  const [physicalOrderDialogOpen, setPhysicalOrderDialogOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

  const [cmsForm, setCmsForm] = useState<StoreContentDTO>(content);
  const [savingCms, setSavingCms] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<UploadStatusInfo | null>(null);
  const [emailStatus, setEmailStatus] = useState<EmailStatusInfo | null>(null);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    pendingLabel?: string;
    variant?: 'default' | 'destructive';
    onConfirm: () => void | boolean | Promise<void | boolean>;
  } | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      const [ordersData, productsData, cmsData, uploadInfo, emailInfo] = await Promise.all([
        apiRequest<OrderDTO[]>('/admin/orders'),
        apiRequest<Product[]>('/admin/products'),
        apiRequest<StoreContentDTO>('/content'),
        apiRequest<UploadStatusInfo>('/admin/upload/status').catch(() => null),
        apiRequest<EmailStatusInfo>('/admin/email/status').catch(() => null),
      ]);
      setOrders(ordersData);
      setProducts(productsData);
      setCmsForm(cmsData);
      setContent(cmsData);
      setUploadStatus(uploadInfo);
      setEmailStatus(emailInfo);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load dashboard');
    }
  }, [setContent]);

  useEffect(() => {
    void checkSession({ force: true });
  }, [checkSession]);

  useEffect(() => {
    if (session) {
      void loadDashboardData();
    }
  }, [session, loadDashboardData]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (isTurnstileRequired && !loginTurnstileToken) {
      toast.error('Complete verification to sign in.');
      return;
    }
    setLoggingIn(true);
    try {
      const user = await apiRequest<AdminSession>('/admin/login', {
        method: 'POST',
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          ...(loginTurnstileToken ? { 'cf-turnstile-response': loginTurnstileToken } : {}),
        }),
      });
      setLoginTurnstileToken(null);
      setSession(user);
      toast.success('Signed in');
    } catch (err) {
      loginTurnstileRef.current?.reset();
      toast.error(err instanceof Error ? err.message : 'Invalid credentials');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async (): Promise<boolean> => {
    try {
      await logoutAdmin();
      toast.success('Signed out');
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to sign out');
      return false;
    }
  };

  const handlePhysicalOrderCreated = async (created: OrderDTO) => {
    setOrders((prev) => [created, ...prev]);
    try {
      const refreshedProducts = await apiRequest<Product[]>('/admin/products');
      setProducts(refreshedProducts);
    } catch {
      // Best-effort refresh; user can still click Refresh
    }
  };

  const handleOrderStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus,
    note?: string
  ): Promise<boolean> => {
    setUpdatingOrderStatus(nextStatus);
    try {
      const updated = await apiRequest<OrderDTO>(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          ...(note?.trim() ? { note: note.trim() } : {}),
        }),
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      if (selectedOrder?.id === updated.id) setSelectedOrder(updated);
      const refreshedProducts = await apiRequest<Product[]>('/admin/products');
      setProducts(refreshedProducts);
      toast.success(
        `${updated.orderNumber} marked ${nextStatus.replace(/_/g, ' ').toLowerCase()}`
      );
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
      return false;
    } finally {
      setUpdatingOrderStatus(null);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    try {
      const res = await apiRequest<{ provider: string; to: string }>('/admin/email/test', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      toast.success(`Test email sent to ${res.to}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send test email');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const existingCategories = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      const trimmed = p.category?.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!map.has(key)) {
        map.set(key, trimmed);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const adjustNumberField = (field: 'stockCount' | 'lowStockThreshold', delta: number) => {
    setProductForm((f) => {
      const current = f[field].trim() === '' ? 0 : Number(f[field]);
      const next = Math.max(0, (Number.isFinite(current) ? current : 0) + delta);
      return { ...f, [field]: String(next) };
    });
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT_FORM);
    setProductDialogOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      slug: product.slug,
      name: product.name,
      description: product.description,
      price: String(product.price),
      category: product.category,
      collectionSlug: product.collectionSlug,
      collectionName: product.collectionName,
      images: [...product.images],
      colorsText: product.colors.join(', '),
      sizesText: product.sizes.join(', '),
      stockCount: String(product.stockCount),
      lowStockThreshold: String(product.lowStockThreshold),
      isFeatured: product.isFeatured,
      isActive: product.isActive,
    });
    setProductDialogOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();

    const parsedPrice = Number(productForm.price);
    const parsedStockCount = Number(productForm.stockCount);
    const parsedLowStockThreshold =
      productForm.lowStockThreshold.trim() === '' ? 0 : Number(productForm.lowStockThreshold);

    if (productForm.price.trim() === '' || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      toast.error('Enter a valid price');
      return;
    }
    if (
      productForm.stockCount.trim() === '' ||
      !Number.isFinite(parsedStockCount) ||
      parsedStockCount < 0
    ) {
      toast.error('Enter a valid stock count');
      return;
    }
    if (!Number.isFinite(parsedLowStockThreshold) || parsedLowStockThreshold < 0) {
      toast.error('Enter a valid low-stock threshold');
      return;
    }
    if (!productForm.category.trim()) {
      toast.error('Select or enter a category');
      return;
    }

    setSavingProduct(true);
    try {
      const activeCollections = content.collections ?? storeConfig.collections;
      const col = activeCollections.find((c) => c.slug === productForm.collectionSlug);
      const payload = {
        slug: productForm.slug.trim().toLowerCase(),
        name: productForm.name.trim(),
        description: productForm.description.trim(),
        price: parsedPrice,
        category: productForm.category.trim(),
        collectionSlug: productForm.collectionSlug,
        collectionName: col?.title ?? productForm.collectionName,
        images: productForm.images,
        colors: productForm.colorsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        sizes: productForm.sizesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        hasVariants: editingProduct?.hasVariants ?? false,
        variants: editingProduct?.variants ?? [],
        stockCount: parsedStockCount,
        reservedCount: editingProduct?.reservedCount ?? 0,
        lowStockThreshold: parsedLowStockThreshold,
        isFeatured: productForm.isFeatured,
        isActive: productForm.isActive,
        details: editingProduct?.details ?? [],
      };

      if (editingProduct) {
        await apiRequest<Product>(`/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Product updated');
      } else {
        await apiRequest<Product>('/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Product created');
      }

      setProductDialogOpen(false);
      await loadDashboardData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductActive = async (product: Product, nextActive: boolean) => {
    try {
      await apiRequest<Product>(`/products/${product.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          slug: product.slug,
          name: product.name,
          description: product.description,
          price: product.price,
          category: product.category,
          collectionSlug: product.collectionSlug,
          collectionName: product.collectionName,
          images: product.images,
          colors: product.colors,
          sizes: product.sizes,
          hasVariants: product.hasVariants,
          variants: product.variants,
          stockCount: product.stockCount,
          reservedCount: product.reservedCount,
          lowStockThreshold: product.lowStockThreshold,
          isFeatured: product.isFeatured,
          isActive: nextActive,
          details: product.details,
        }),
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, isActive: nextActive } : p))
      );
      toast.success(`${product.name} ${nextActive ? 'activated' : 'hidden'}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update product');
    }
  };

  const handleDeleteProduct = async (product: Product): Promise<boolean> => {
    try {
      await apiRequest(`/products/${product.id}`, { method: 'DELETE' });
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      toast.success(`Deleted ${product.name}`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete product');
      return false;
    }
  };

  const handleSaveCms = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCms(true);
    try {
      const updated = await apiRequest<StoreContentDTO>('/content', {
        method: 'PUT',
        body: JSON.stringify(cmsForm),
      });
      setCmsForm(updated);
      setContent(updated);
      toast.success('Storefront saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setSavingCms(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="max-w-md mx-auto px-6 py-24 text-center text-xs text-muted-foreground">
        Loading...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-md mx-auto px-6 py-20">
        <Card className="rounded-sm shadow-none">
          <CardHeader>
            <CardTitle className="text-lg font-bold tracking-tight">
              {content.brandName || storeConfig.meta.brandName} Admin
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="adminEmail" className="text-xs">
                  Email
                </Label>
                <Input
                  id="adminEmail"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="min-h-[44px] rounded-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adminPassword" className="text-xs">
                  Password
                </Label>
                <Input
                  id="adminPassword"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="min-h-[44px] rounded-sm"
                />
              </div>
              <TurnstileWidget
                ref={loginTurnstileRef}
                action="admin-login"
                onTokenChange={setLoginTurnstileToken}
              />
              <Button
                type="submit"
                disabled={loggingIn || (isTurnstileRequired && !loginTurnstileToken)}
                className="w-full min-h-[44px] rounded-sm text-xs font-semibold uppercase tracking-wider"
              >
                {loggingIn ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10 pb-24 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Admin</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Signed in as {session.email}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => void loadDashboardData()}
            className="min-h-[44px] rounded-sm text-xs gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              setConfirmAction({
                title: 'Sign out of Admin?',
                description: `You will end your current admin session (${session.email}) and need to sign in again to access the dashboard.`,
                confirmLabel: 'Sign Out',
                pendingLabel: 'Signing out...',
                variant: 'default',
                onConfirm: handleLogout,
              })
            }
            className="min-h-[44px] rounded-sm text-xs gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="orders" className="space-y-6">
        <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2 sm:grid-cols-4 rounded-sm h-auto sm:h-11">
          <TabsTrigger value="orders" className="rounded-sm text-xs min-h-[40px]">
            Orders ({orders.length})
          </TabsTrigger>
          <TabsTrigger value="inventory" className="rounded-sm text-xs min-h-[40px]">
            Inventory ({products.length})
          </TabsTrigger>
          <TabsTrigger value="taxonomy" className="rounded-sm text-xs min-h-[40px]">
            Collections & Nav
          </TabsTrigger>
          <TabsTrigger value="cms" className="rounded-sm text-xs min-h-[40px]">
            Storefront
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders">
          <TabPanelTransition className="space-y-4">
            <AdminOrdersSection
              orders={orders}
              onManageOrder={setSelectedOrder}
              onRecordPhysicalOrder={() => setPhysicalOrderDialogOpen(true)}
            />
          </TabPanelTransition>
        </TabsContent>

        <TabsContent value="inventory">
          <TabPanelTransition className="space-y-4">
            <AdminInventorySection
              products={products}
              categories={existingCategories}
              onAddProduct={openCreateProduct}
              onEditProduct={openEditProduct}
              onDeleteProduct={(product) =>
                setConfirmAction({
                  title: `Delete "${product.name}"?`,
                  description: `This permanently deletes "${product.name}" from your catalog and inventory. This action cannot be undone.`,
                  confirmLabel: 'Delete Product',
                  pendingLabel: 'Deleting...',
                  variant: 'destructive',
                  onConfirm: () => handleDeleteProduct(product),
                })
              }
              onToggleActive={(product, checked) => void handleToggleProductActive(product, checked)}
            />
          </TabPanelTransition>
        </TabsContent>

        <TabsContent value="taxonomy">
          <TabPanelTransition className="space-y-6">
          <form onSubmit={handleSaveCms} className="space-y-6">
            <Card className="rounded-sm shadow-none">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider">
                  Collections ({(cmsForm.collections ?? storeConfig.collections).length})
                </CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const current = cmsForm.collections ?? storeConfig.collections;
                    const nextIndex = current.length + 1;
                    const newCol: CollectionTile = {
                      slug: `new-collection-${nextIndex}`,
                      title: `New Collection ${nextIndex}`,
                      description: '',
                      image: '',
                      bannerColor: '#A99986',
                    };
                    setCmsForm((f) => ({ ...f, collections: [...current, newCol] }));
                  }}
                  className="min-h-[40px] rounded-sm text-xs gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Collection</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {(cmsForm.collections ?? storeConfig.collections).map((col, idx) => (
                  <div
                    key={idx}
                    className="p-4 border border-border rounded-sm space-y-3 bg-muted/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">
                        {col.title || 'Untitled'}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Move collection ${idx + 1} up`}
                          disabled={idx === 0}
                          onClick={() => {
                            const current = cmsForm.collections ?? storeConfig.collections;
                            setCmsForm((f) => ({
                              ...f,
                              collections: moveArrayItem(current, idx, idx - 1),
                            }));
                          }}
                          className="min-h-[36px] min-w-[36px]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Move collection ${idx + 1} down`}
                          disabled={idx === (cmsForm.collections ?? storeConfig.collections).length - 1}
                          onClick={() => {
                            const current = cmsForm.collections ?? storeConfig.collections;
                            setCmsForm((f) => ({
                              ...f,
                              collections: moveArrayItem(current, idx, idx + 1),
                            }));
                          }}
                          className="min-h-[36px] min-w-[36px]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const label = col.title || 'Untitled';
                            setConfirmAction({
                              title: `Remove collection "${label}"?`,
                              description: `This removes "${label}" from your collections list. Click Save Collections & Navigation to apply changes to the storefront.`,
                              confirmLabel: 'Remove',
                              variant: 'destructive',
                              onConfirm: () => {
                                setCmsForm((f) => {
                                  const current = f.collections ?? storeConfig.collections;
                                  return {
                                    ...f,
                                    collections: current.filter((_, i) => i !== idx),
                                  };
                                });
                              },
                            });
                          }}
                          className="min-h-[36px] text-xs text-destructive hover:text-destructive gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Title *</Label>
                        <Input
                          required
                          value={col.title}
                          onChange={(e) => {
                            const nextTitle = e.target.value;
                            const current = [...(cmsForm.collections ?? storeConfig.collections)];
                            current[idx] = { ...current[idx], title: nextTitle };
                            setCmsForm((f) => ({ ...f, collections: current }));
                          }}
                          className="min-h-[44px] rounded-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">URL Slug *</Label>
                        <Input
                          required
                          value={col.slug}
                          onChange={(e) => {
                            const nextSlug = e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9-]/g, '-');
                            const current = [...(cmsForm.collections ?? storeConfig.collections)];
                            current[idx] = { ...current[idx], slug: nextSlug };
                            setCmsForm((f) => ({ ...f, collections: current }));
                          }}
                          className="min-h-[44px] rounded-sm font-mono text-xs"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Banner Color</Label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={col.bannerColor || '#A99986'}
                            onChange={(e) => {
                              const current = [...(cmsForm.collections ?? storeConfig.collections)];
                              current[idx] = { ...current[idx], bannerColor: e.target.value };
                              setCmsForm((f) => ({ ...f, collections: current }));
                            }}
                            className="h-11 w-12 rounded-sm border border-border bg-background p-1 cursor-pointer"
                          />
                          <Input
                            value={col.bannerColor}
                            onChange={(e) => {
                              const current = [...(cmsForm.collections ?? storeConfig.collections)];
                              current[idx] = { ...current[idx], bannerColor: e.target.value };
                              setCmsForm((f) => ({ ...f, collections: current }));
                            }}
                            className="min-h-[44px] rounded-sm font-mono text-xs"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                      <ImageUploadField
                        label="Cover Image"
                        folder="collections"
                        aspectClassName="aspect-[16/10]"
                        value={col.image}
                        onChange={(nextUrl) => {
                          const current = [...(cmsForm.collections ?? storeConfig.collections)];
                          current[idx] = { ...current[idx], image: nextUrl };
                          setCmsForm((f) => ({ ...f, collections: current }));
                        }}
                      />
                      <div className="space-y-1.5">
                        <Label className="text-xs">Description</Label>
                        <Textarea
                          rows={4}
                          value={col.description}
                          onChange={(e) => {
                            const current = [...(cmsForm.collections ?? storeConfig.collections)];
                            current[idx] = { ...current[idx], description: e.target.value };
                            setCmsForm((f) => ({ ...f, collections: current }));
                          }}
                          className="rounded-sm"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="rounded-sm shadow-none">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-sm font-semibold uppercase tracking-wider">
                  Navigation & Category Groups
                </CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const current = cmsForm.navigation ?? storeConfig.navigation;
                    const newNav: NavItem = {
                      label: 'New Category',
                      href: '/products',
                      children: [],
                    };
                    setCmsForm((f) => ({ ...f, navigation: [...current, newNav] }));
                  }}
                  className="min-h-[40px] rounded-sm text-xs gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Nav Item</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {(cmsForm.navigation ?? storeConfig.navigation).map((nav, navIdx) => (
                  <div
                    key={navIdx}
                    className="p-4 border border-border rounded-sm space-y-3 bg-muted/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">
                        {nav.label || 'Untitled'}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Move nav item ${navIdx + 1} up`}
                          disabled={navIdx === 0}
                          onClick={() => {
                            const current = cmsForm.navigation ?? storeConfig.navigation;
                            setCmsForm((f) => ({
                              ...f,
                              navigation: moveArrayItem(current, navIdx, navIdx - 1),
                            }));
                          }}
                          className="min-h-[36px] min-w-[36px]"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Move nav item ${navIdx + 1} down`}
                          disabled={navIdx === (cmsForm.navigation ?? storeConfig.navigation).length - 1}
                          onClick={() => {
                            const current = cmsForm.navigation ?? storeConfig.navigation;
                            setCmsForm((f) => ({
                              ...f,
                              navigation: moveArrayItem(current, navIdx, navIdx + 1),
                            }));
                          }}
                          className="min-h-[36px] min-w-[36px]"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const label = nav.label || 'Untitled';
                            const childCount = nav.children?.length ?? 0;
                            const subLinkNote =
                              childCount > 0
                                ? ` and its ${childCount} sub-link${childCount === 1 ? '' : 's'}`
                                : '';
                            setConfirmAction({
                              title: `Remove navigation item "${label}"?`,
                              description: `This removes "${label}"${subLinkNote} from your navigation menu. Click Save Collections & Navigation to apply changes to the storefront.`,
                              confirmLabel: 'Remove',
                              variant: 'destructive',
                              onConfirm: () => {
                                setCmsForm((f) => {
                                  const current = f.navigation ?? storeConfig.navigation;
                                  return {
                                    ...f,
                                    navigation: current.filter((_, i) => i !== navIdx),
                                  };
                                });
                              },
                            });
                          }}
                          className="min-h-[36px] text-xs text-destructive hover:text-destructive gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Label *</Label>
                        <Input
                          required
                          value={nav.label}
                          onChange={(e) => {
                            const current = [...(cmsForm.navigation ?? storeConfig.navigation)];
                            current[navIdx] = { ...current[navIdx], label: e.target.value };
                            setCmsForm((f) => ({ ...f, navigation: current }));
                          }}
                          className="min-h-[44px] rounded-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Link *</Label>
                        <Input
                          required
                          value={nav.href}
                          onChange={(e) => {
                            const current = [...(cmsForm.navigation ?? storeConfig.navigation)];
                            current[navIdx] = { ...current[navIdx], href: e.target.value };
                            setCmsForm((f) => ({ ...f, navigation: current }));
                          }}
                          placeholder="/products?category=Tops"
                          className="min-h-[44px] rounded-sm font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="pl-3 border-l-2 border-border space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-muted-foreground">Sub-links</Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const current = [...(cmsForm.navigation ?? storeConfig.navigation)];
                            const nextChildren = [
                              ...(current[navIdx].children ?? []),
                              { label: 'New Subcategory', href: '/products?category=' },
                            ];
                            current[navIdx] = { ...current[navIdx], children: nextChildren };
                            setCmsForm((f) => ({ ...f, navigation: current }));
                          }}
                          className="h-8 text-xs gap-1"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Sub-link</span>
                        </Button>
                      </div>
                      {(nav.children ?? []).map((child, childIdx) => (
                        <div key={childIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <Input
                            required
                            value={child.label}
                            onChange={(e) => {
                              const current = [...(cmsForm.navigation ?? storeConfig.navigation)];
                              const nextChildren = [...(current[navIdx].children ?? [])];
                              nextChildren[childIdx] = {
                                ...nextChildren[childIdx],
                                label: e.target.value,
                              };
                              current[navIdx] = { ...current[navIdx], children: nextChildren };
                              setCmsForm((f) => ({ ...f, navigation: current }));
                            }}
                            placeholder="Sub-link label"
                            className="sm:col-span-5 min-h-[40px] rounded-sm text-xs"
                          />
                          <Input
                            required
                            value={child.href}
                            onChange={(e) => {
                              const current = [...(cmsForm.navigation ?? storeConfig.navigation)];
                              const nextChildren = [...(current[navIdx].children ?? [])];
                              nextChildren[childIdx] = {
                                ...nextChildren[childIdx],
                                href: e.target.value,
                              };
                              current[navIdx] = { ...current[navIdx], children: nextChildren };
                              setCmsForm((f) => ({ ...f, navigation: current }));
                            }}
                            placeholder="/products?category=..."
                            className="sm:col-span-5 min-h-[40px] rounded-sm font-mono text-xs"
                          />
                          <div className="sm:col-span-2 flex items-center justify-end gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Move sub-link up"
                              disabled={childIdx === 0}
                              onClick={() => {
                                const current = [...(cmsForm.navigation ?? storeConfig.navigation)];
                                const nextChildren = moveArrayItem(
                                  current[navIdx].children ?? [],
                                  childIdx,
                                  childIdx - 1
                                );
                                current[navIdx] = { ...current[navIdx], children: nextChildren };
                                setCmsForm((f) => ({ ...f, navigation: current }));
                              }}
                              className="min-h-[40px] min-w-[32px]"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Move sub-link down"
                              disabled={childIdx === (nav.children ?? []).length - 1}
                              onClick={() => {
                                const current = [...(cmsForm.navigation ?? storeConfig.navigation)];
                                const nextChildren = moveArrayItem(
                                  current[navIdx].children ?? [],
                                  childIdx,
                                  childIdx + 1
                                );
                                current[navIdx] = { ...current[navIdx], children: nextChildren };
                                setCmsForm((f) => ({ ...f, navigation: current }));
                              }}
                              className="min-h-[40px] min-w-[32px]"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Remove sub-link"
                              onClick={() => {
                                const childLabel = child.label || 'Untitled';
                                const parentLabel = nav.label || 'Untitled';
                                setConfirmAction({
                                  title: `Remove sub-link "${childLabel}"?`,
                                  description: `This removes "${childLabel}" from "${parentLabel}". Click Save Collections & Navigation to apply changes to the storefront.`,
                                  confirmLabel: 'Remove',
                                  variant: 'destructive',
                                  onConfirm: () => {
                                    setCmsForm((f) => {
                                      const current = [...(f.navigation ?? storeConfig.navigation)];
                                      if (!current[navIdx]) return f;
                                      const nextChildren = (current[navIdx].children ?? []).filter(
                                        (_, i) => i !== childIdx
                                      );
                                      current[navIdx] = {
                                        ...current[navIdx],
                                        children: nextChildren.length > 0 ? nextChildren : undefined,
                                      };
                                      return { ...f, navigation: current };
                                    });
                                  },
                                });
                              }}
                              className="min-h-[40px] min-w-[32px] text-destructive hover:text-destructive"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Button
              type="submit"
              disabled={savingCms}
              className="min-h-[44px] px-6 rounded-sm text-xs font-semibold uppercase tracking-wider"
            >
              {savingCms ? 'Saving...' : 'Save Collections & Navigation'}
            </Button>
          </form>
          </TabPanelTransition>
        </TabsContent>

        <TabsContent value="cms">
          <TabPanelTransition className="space-y-6">
          <Card className="rounded-sm shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider">
                Integrations
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border text-xs">
              <div className="pb-3 flex items-center justify-between gap-3">
                <p className="font-medium">Media Uploads</p>
                <span className="text-muted-foreground">
                  {uploadStatus?.provider === 'cloudinary'
                    ? 'Active'
                    : uploadStatus?.provider === 'local'
                      ? 'Local'
                      : uploadStatus
                        ? 'Not configured'
                        : 'Checking...'}
                </span>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">Email Notifications</p>
                    <span className="text-muted-foreground">
                      ·{' '}
                      {emailStatus?.provider === 'resend'
                        ? 'Active'
                        : emailStatus?.provider === 'console'
                          ? 'Console'
                          : emailStatus
                            ? 'Not configured'
                            : 'Checking...'}
                    </span>
                  </div>
                  <p className="text-muted-foreground truncate">
                    Admin alerts: {emailStatus?.merchantRecipient || 'Not set'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={sendingTestEmail}
                  onClick={() => void handleSendTestEmail()}
                  className="min-h-[38px] rounded-sm text-xs gap-1.5 shrink-0"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{sendingTestEmail ? 'Sending...' : 'Send Test Email'}</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-sm shadow-none">
            <CardHeader>
              <CardTitle className="text-sm font-semibold uppercase tracking-wider">
                Storefront Content
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveCms} className="space-y-6 w-full">
                <div className="space-y-4 pb-5 border-b border-border">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Brand Identity &amp; Logo
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Brand Name</Label>
                      <Input
                        value={cmsForm.brandName ?? ''}
                        onChange={(e) =>
                          setCmsForm((f) => ({ ...f, brandName: e.target.value }))
                        }
                        placeholder={storeConfig.meta.brandName}
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tagline</Label>
                      <Input
                        value={cmsForm.brandTagline ?? ''}
                        onChange={(e) =>
                          setCmsForm((f) => ({ ...f, brandTagline: e.target.value }))
                        }
                        placeholder={storeConfig.meta.tagline}
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Footer Brand Description</Label>
                    <Textarea
                      rows={2}
                      value={cmsForm.brandDescription ?? ''}
                      onChange={(e) =>
                        setCmsForm((f) => ({ ...f, brandDescription: e.target.value }))
                      }
                      placeholder={storeConfig.meta.description}
                      className="rounded-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <ImageUploadField
                      label="Header Logo"
                      folder="cms"
                      aspectClassName="aspect-[16/6]"
                      helperText="Transparent PNG or WebP works best"
                      value={cmsForm.brandLogoUrl ?? ''}
                      onChange={(nextUrl) =>
                        setCmsForm((f) => ({ ...f, brandLogoUrl: nextUrl }))
                      }
                    />
                    <ImageUploadField
                      label="Footer Logo"
                      folder="cms"
                      aspectClassName="aspect-[16/6]"
                      helperText="Optional. Uses header logo if empty."
                      value={cmsForm.brandLogoDarkUrl ?? ''}
                      onChange={(nextUrl) =>
                        setCmsForm((f) => ({ ...f, brandLogoDarkUrl: nextUrl }))
                      }
                    />
                    <ImageUploadField
                      label="Favicon"
                      folder="cms"
                      aspectClassName="aspect-[16/6]"
                      helperText="Square PNG/WebP (64×64). Uses header logo if empty."
                      value={cmsForm.faviconUrl ?? ''}
                      onChange={(nextUrl) =>
                        setCmsForm((f) => ({ ...f, faviconUrl: nextUrl }))
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Announcement Banner</Label>
                  <Input
                    value={cmsForm.announcementText}
                    onChange={(e) =>
                      setCmsForm((f) => ({ ...f, announcementText: e.target.value }))
                    }
                    className="min-h-[44px] rounded-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Hero Headline</Label>
                    <Input
                      value={cmsForm.heroHeadline}
                      onChange={(e) =>
                        setCmsForm((f) => ({ ...f, heroHeadline: e.target.value }))
                      }
                      className="min-h-[44px] rounded-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Hero Button Label</Label>
                    <Input
                      value={cmsForm.heroCtaLabel}
                      onChange={(e) =>
                        setCmsForm((f) => ({ ...f, heroCtaLabel: e.target.value }))
                      }
                      className="min-h-[44px] rounded-sm"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Hero Subheadline</Label>
                  <Textarea
                    value={cmsForm.heroSubheadline}
                    onChange={(e) =>
                      setCmsForm((f) => ({ ...f, heroSubheadline: e.target.value }))
                    }
                    rows={2}
                    className="rounded-sm"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ImageUploadField
                    label="Hero Banner Image"
                    folder="hero"
                    aspectClassName="aspect-[16/9]"
                    value={cmsForm.heroImage}
                    onChange={(nextUrl) =>
                      setCmsForm((f) => ({ ...f, heroImage: nextUrl }))
                    }
                  />
                  <ImageUploadField
                    label="Feature Banner Image"
                    folder="cms"
                    aspectClassName="aspect-[16/9]"
                    value={cmsForm.videoBannerImage}
                    onChange={(nextUrl) =>
                      setCmsForm((f) => ({ ...f, videoBannerImage: nextUrl }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Brand Story Headline</Label>
                  <Input
                    value={cmsForm.storyHeadline}
                    onChange={(e) =>
                      setCmsForm((f) => ({ ...f, storyHeadline: e.target.value }))
                    }
                    className="min-h-[44px] rounded-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Brand Story Body</Label>
                  <Textarea
                    value={cmsForm.storyBody}
                    onChange={(e) => setCmsForm((f) => ({ ...f, storyBody: e.target.value }))}
                    rows={3}
                    className="rounded-sm"
                  />
                </div>
                <ProductImagesField
                  label="Brand Story Photos"
                  folder="cms"
                  maxImages={4}
                  images={cmsForm.storyImages}
                  onChange={(storyImages) =>
                    setCmsForm((f) => ({ ...f, storyImages }))
                  }
                />

                <div className="space-y-4 pt-5 border-t border-border">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Contact &amp; Social Links
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Support Email</Label>
                      <Input
                        type="email"
                        value={cmsForm.supportEmail ?? ''}
                        onChange={(e) =>
                          setCmsForm((f) => ({ ...f, supportEmail: e.target.value }))
                        }
                        placeholder={storeConfig.meta.supportEmail}
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Phone / Viber</Label>
                      <Input
                        value={cmsForm.supportPhone ?? ''}
                        onChange={(e) =>
                          setCmsForm((f) => ({ ...f, supportPhone: e.target.value }))
                        }
                        placeholder="+63 917 000 0000"
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs">Business Address</Label>
                      <Input
                        value={cmsForm.businessAddress ?? ''}
                        onChange={(e) =>
                          setCmsForm((f) => ({ ...f, businessAddress: e.target.value }))
                        }
                        placeholder={
                          storeConfig.meta.businessAddress ||
                          'Unit 4B, 123 Ayala Avenue, Makati City, Metro Manila, Philippines'
                        }
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                    <label className="sm:col-span-2 flex items-center justify-between gap-4 p-3.5 border border-border rounded-sm bg-muted/20 cursor-pointer">
                      <div className="space-y-0.5">
                        <span className="text-xs font-semibold block">Allow Store Pickup</span>
                        <span className="text-[11px] text-muted-foreground block">
                          Uses your business address at checkout.
                        </span>
                      </div>
                      <Switch
                        checked={
                          cmsForm.enableStorePickup ??
                          storeConfig.features.enableStorePickup ??
                          true
                        }
                        onCheckedChange={(checked) =>
                          setCmsForm((f) => ({ ...f, enableStorePickup: checked }))
                        }
                      />
                    </label>
                    {(
                      [
                        ['messenger', 'Messenger URL', 'https://m.me/yourbrand'],
                        ['viber', 'Viber Link', 'viber://chat?number=%2B639170000000'],
                        ['instagram', 'Instagram URL', 'https://instagram.com/yourbrand'],
                        ['facebook', 'Facebook URL', 'https://facebook.com/yourbrand'],
                        ['tiktok', 'TikTok URL', 'https://tiktok.com/@yourbrand'],
                        ['youtube', 'YouTube URL', 'https://youtube.com/@yourbrand'],
                      ] as const
                    ).map(([key, label, placeholder]) => (
                      <div key={key} className="space-y-1.5">
                        <Label className="text-xs">{label}</Label>
                        <Input
                          value={cmsForm.socialLinks?.[key] ?? ''}
                          onChange={(e) =>
                            setCmsForm((f) => ({
                              ...f,
                              socialLinks: {
                                ...(f.socialLinks ?? {}),
                                [key]: e.target.value,
                              },
                            }))
                          }
                          placeholder={placeholder}
                          className="min-h-[44px] rounded-sm"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-5 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Testimonials
                    </h3>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setCmsForm((f) => ({
                          ...f,
                          pressQuotes: [
                            ...f.pressQuotes,
                            { quote: '', source: '', role: '', rating: 5 },
                          ],
                        }))
                      }
                      className="min-h-[36px] rounded-sm text-xs gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Quote</span>
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="cms-quotes-title" className="text-xs">
                        Section Heading
                      </Label>
                      <Input
                        id="cms-quotes-title"
                        value={cmsForm.pressQuotesTitle ?? ''}
                        onChange={(e) =>
                          setCmsForm((f) => ({ ...f, pressQuotesTitle: e.target.value }))
                        }
                        placeholder="What People Say"
                        className="min-h-[40px] rounded-sm text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cms-quotes-subtitle" className="text-xs">
                        Section Subtitle
                      </Label>
                      <Input
                        id="cms-quotes-subtitle"
                        value={cmsForm.pressQuotesSubtitle ?? ''}
                        onChange={(e) =>
                          setCmsForm((f) => ({ ...f, pressQuotesSubtitle: e.target.value }))
                        }
                        placeholder="Customer feedback"
                        className="min-h-[40px] rounded-sm text-xs"
                      />
                    </div>
                  </div>
                  {cmsForm.pressQuotes.map((pq, idx) => (
                    <div key={idx} className="border border-border rounded-sm p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          Quote #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={idx === 0}
                            onClick={() =>
                              setCmsForm((f) => ({
                                ...f,
                                pressQuotes: moveArrayItem(f.pressQuotes, idx, idx - 1),
                              }))
                            }
                            className="h-7 w-7 rounded-sm"
                            aria-label="Move quote up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={idx === cmsForm.pressQuotes.length - 1}
                            onClick={() =>
                              setCmsForm((f) => ({
                                ...f,
                                pressQuotes: moveArrayItem(f.pressQuotes, idx, idx + 1),
                              }))
                            }
                            className="h-7 w-7 rounded-sm"
                            aria-label="Move quote down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              setConfirmAction({
                                title: pq.source
                                  ? `Remove press quote from "${pq.source}"?`
                                  : 'Remove press quote?',
                                description:
                                  'This removes this press quote from your storefront. Click Save Storefront Content to apply changes.',
                                confirmLabel: 'Remove',
                                variant: 'destructive',
                                onConfirm: () =>
                                  setCmsForm((f) => ({
                                    ...f,
                                    pressQuotes: f.pressQuotes.filter((_, i) => i !== idx),
                                  })),
                              })
                            }
                            className="h-7 w-7 rounded-sm text-destructive"
                            aria-label="Remove quote"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                      <Textarea
                        rows={2}
                        value={pq.quote}
                        onChange={(e) => {
                          const next = [...cmsForm.pressQuotes];
                          next[idx] = { ...next[idx], quote: e.target.value };
                          setCmsForm((f) => ({ ...f, pressQuotes: next }));
                        }}
                        placeholder="Quote text"
                        className="rounded-sm text-xs"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Input
                          value={pq.source}
                          onChange={(e) => {
                            const next = [...cmsForm.pressQuotes];
                            next[idx] = { ...next[idx], source: e.target.value };
                            setCmsForm((f) => ({ ...f, pressQuotes: next }));
                          }}
                          placeholder="Name or Publication"
                          className="min-h-[40px] rounded-sm text-xs"
                        />
                        <Input
                          value={pq.role ?? ''}
                          onChange={(e) => {
                            const next = [...cmsForm.pressQuotes];
                            next[idx] = { ...next[idx], role: e.target.value };
                            setCmsForm((f) => ({ ...f, pressQuotes: next }));
                          }}
                          placeholder="Role / Subtitle (optional)"
                          className="min-h-[40px] rounded-sm text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3 pt-5 border-t border-border">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      FAQs
                    </h3>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setCmsForm((f) => ({
                          ...f,
                          faqs: [...f.faqs, { question: '', answer: '' }],
                        }))
                      }
                      className="min-h-[36px] rounded-sm text-xs gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add FAQ</span>
                    </Button>
                  </div>
                  {cmsForm.faqs.map((faq, idx) => (
                    <div key={idx} className="border border-border rounded-sm p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-muted-foreground">
                          FAQ #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={idx === 0}
                            onClick={() =>
                              setCmsForm((f) => ({
                                ...f,
                                faqs: moveArrayItem(f.faqs, idx, idx - 1),
                              }))
                            }
                            className="h-7 w-7 rounded-sm"
                            aria-label="Move FAQ up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={idx === cmsForm.faqs.length - 1}
                            onClick={() =>
                              setCmsForm((f) => ({
                                ...f,
                                faqs: moveArrayItem(f.faqs, idx, idx + 1),
                              }))
                            }
                            className="h-7 w-7 rounded-sm"
                            aria-label="Move FAQ down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              setConfirmAction({
                                title: 'Remove FAQ item?',
                                description: `${
                                  faq.question
                                    ? `This removes "${faq.question}" from your FAQ list.`
                                    : 'This removes this FAQ item from your storefront.'
                                } Click Save Storefront Content to apply changes.`,
                                confirmLabel: 'Remove',
                                variant: 'destructive',
                                onConfirm: () =>
                                  setCmsForm((f) => ({
                                    ...f,
                                    faqs: f.faqs.filter((_, i) => i !== idx),
                                  })),
                              })
                            }
                            className="h-7 w-7 rounded-sm text-destructive"
                            aria-label="Remove FAQ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                      <Input
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...cmsForm.faqs];
                          next[idx] = { ...next[idx], question: e.target.value };
                          setCmsForm((f) => ({ ...f, faqs: next }));
                        }}
                        placeholder="Question"
                        className="min-h-[40px] rounded-sm text-xs"
                      />
                      <Textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => {
                          const next = [...cmsForm.faqs];
                          next[idx] = { ...next[idx], answer: e.target.value };
                          setCmsForm((f) => ({ ...f, faqs: next }));
                        }}
                        placeholder="Answer"
                        className="rounded-sm text-xs"
                      />
                    </div>
                  ))}
                </div>

                <Button
                  type="submit"
                  disabled={savingCms}
                  className="min-h-[44px] px-6 rounded-sm text-xs font-semibold uppercase tracking-wider"
                >
                  {savingCms ? 'Saving...' : 'Save Changes'}
                </Button>
              </form>
            </CardContent>
          </Card>
          </TabPanelTransition>
        </TabsContent>
      </Tabs>

      {/* Order Detail & Status Transition Dialog */}
      <OrderDetailDialog
        order={selectedOrder}
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedOrder(null);
          }
        }}
        onStatusChange={handleOrderStatusChange}
        updatingStatus={updatingOrderStatus}
      />

      {/* Record Physical Order Dialog */}
      <PhysicalOrderDialog
        open={physicalOrderDialogOpen}
        onOpenChange={setPhysicalOrderDialogOpen}
        products={products}
        onOrderCreated={handlePhysicalOrderCreated}
      />

      {/* Create / Edit Product Dialog */}
      <Dialog open={productDialogOpen} onOpenChange={setProductDialogOpen}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-[960px] max-h-[92dvh] lg:h-[min(85vh,560px)] flex flex-col gap-0 p-0 overflow-hidden rounded-lg">
          <DialogHeader className="shrink-0 border-b border-border px-4 py-3.5 sm:px-6 text-left">
            <DialogTitle className="text-base font-bold pr-8">
              {editingProduct ? `Edit ${editingProduct.name}` : 'Add Product'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveProduct} className="flex flex-1 flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
                {/* Left Column: Product Details */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Name *</Label>
                      <Input
                        required
                        value={productForm.name}
                        onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Slug *</Label>
                      <Input
                        required
                        value={productForm.slug}
                        onChange={(e) => setProductForm((f) => ({ ...f, slug: e.target.value }))}
                        placeholder="minimal-tee"
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Price *</Label>
                      <div className="relative flex items-center">
                        <span className="pointer-events-none absolute left-3 text-xs text-muted-foreground">
                          {storeConfig.meta.currencySymbol}
                        </span>
                        <Input
                          type="text"
                          inputMode="decimal"
                          required
                          placeholder="0"
                          value={productForm.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (/^\d*\.?\d*$/.test(val)) {
                              setProductForm((f) => ({ ...f, price: val }));
                            }
                          }}
                          className="min-h-[44px] rounded-sm pl-7 tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Stock Count *</Label>
                      <div className="flex items-center rounded-sm border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => adjustNumberField('stockCount', -1)}
                          disabled={Number(productForm.stockCount || '0') <= 0}
                          aria-label="Decrease stock count"
                          className="h-[42px] w-9 shrink-0 rounded-none border-r border-input"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          placeholder="0"
                          value={productForm.stockCount}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (/^\d*$/.test(val)) {
                              setProductForm((f) => ({ ...f, stockCount: val }));
                            }
                          }}
                          className="h-[42px] w-full min-w-0 bg-transparent px-2 text-center text-sm tabular-nums outline-none"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => adjustNumberField('stockCount', 1)}
                          aria-label="Increase stock count"
                          className="h-[42px] w-9 shrink-0 rounded-none border-l border-input"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Low Stock Threshold</Label>
                      <div className="flex items-center rounded-sm border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => adjustNumberField('lowStockThreshold', -1)}
                          disabled={Number(productForm.lowStockThreshold || '0') <= 0}
                          aria-label="Decrease low stock threshold"
                          className="h-[42px] w-9 shrink-0 rounded-none border-r border-input"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={productForm.lowStockThreshold}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (/^\d*$/.test(val)) {
                              setProductForm((f) => ({ ...f, lowStockThreshold: val }));
                            }
                          }}
                          className="h-[42px] w-full min-w-0 bg-transparent px-2 text-center text-sm tabular-nums outline-none"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => adjustNumberField('lowStockThreshold', 1)}
                          aria-label="Increase low stock threshold"
                          className="h-[42px] w-9 shrink-0 rounded-none border-l border-input"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Category *</Label>
                      <CategoryCombobox
                        required
                        value={productForm.category}
                        onChange={(category) => setProductForm((f) => ({ ...f, category }))}
                        categories={existingCategories}
                        placeholder="Select or type category"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Collection</Label>
                      <Select
                        value={productForm.collectionSlug}
                        onValueChange={(v) =>
                          setProductForm((f) => ({ ...f, collectionSlug: v }))
                        }
                      >
                        <SelectTrigger className="min-h-[44px] rounded-sm text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(content.collections ?? storeConfig.collections).map((c) => (
                            <SelectItem key={c.slug} value={c.slug} className="text-xs">
                              {c.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Colors</Label>
                      <Input
                        value={productForm.colorsText}
                        onChange={(e) => setProductForm((f) => ({ ...f, colorsText: e.target.value }))}
                        placeholder="Black, Sand"
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Sizes</Label>
                      <Input
                        value={productForm.sizesText}
                        onChange={(e) => setProductForm((f) => ({ ...f, sizesText: e.target.value }))}
                        placeholder="S, M, L, XL"
                        className="min-h-[44px] rounded-sm"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Description *</Label>
                    <Textarea
                      required
                      rows={3}
                      value={productForm.description}
                      onChange={(e) => setProductForm((f) => ({ ...f, description: e.target.value }))}
                      className="rounded-sm"
                    />
                  </div>
                </div>

                {/* Right Column: Product Photos */}
                <div className="lg:col-span-5 lg:border-l lg:border-border lg:pl-6">
                  <ProductImagesField
                    images={productForm.images}
                    onChange={(images) => setProductForm((f) => ({ ...f, images }))}
                    gridClassName="grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5"
                  />
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-border bg-muted/20 px-4 py-3 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Switch
                  checked={productForm.isFeatured}
                  onCheckedChange={(v) => setProductForm((f) => ({ ...f, isFeatured: v }))}
                />
                <span>Featured on Home</span>
              </label>

              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setProductDialogOpen(false)}
                  className="min-h-[44px] px-4 rounded-sm text-xs uppercase tracking-wider"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingProduct}
                  className="min-h-[44px] px-6 rounded-sm text-xs uppercase tracking-wider"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {confirmAction && (
        <ConfirmDialog
          open={Boolean(confirmAction)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setConfirmAction(null);
          }}
          title={confirmAction.title}
          description={confirmAction.description}
          confirmLabel={confirmAction.confirmLabel}
          pendingLabel={confirmAction.pendingLabel}
          variant={confirmAction.variant}
          onConfirm={confirmAction.onConfirm}
        />
      )}
    </div>
  );
}
