import type { InventoryStatus, Product } from '@shared/types';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { InventoryBadge } from '@/components/commerce/InventoryBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatPrice, getAvailableStock, getInventoryStatus } from '@/lib/format';
import { cn } from '@/lib/utils';

type StockFilter = 'ALL' | InventoryStatus;
type VisibilityFilter = 'ALL' | 'ACTIVE' | 'HIDDEN';
type SortOption =
  | 'date_desc'
  | 'date_asc'
  | 'category_asc'
  | 'category_desc'
  | 'name_asc'
  | 'name_desc'
  | 'stock_asc'
  | 'stock_desc'
  | 'price_asc'
  | 'price_desc';

type SortColumn = 'date' | 'category' | 'name' | 'stock' | 'price';

interface AdminInventorySectionProps {
  products: Product[];
  categories: string[];
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onToggleActive: (product: Product, nextActive: boolean) => void;
}

const SORT_LABELS: { value: SortOption; label: string }[] = [
  { value: 'date_desc', label: 'Date Added: Newest' },
  { value: 'date_asc', label: 'Date Added: Oldest' },
  { value: 'category_asc', label: 'Category: A–Z' },
  { value: 'category_desc', label: 'Category: Z–A' },
  { value: 'name_asc', label: 'Name: A–Z' },
  { value: 'name_desc', label: 'Name: Z–A' },
  { value: 'stock_asc', label: 'Available Stock: Low to High' },
  { value: 'stock_desc', label: 'Available Stock: High to Low' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function getTimestamp(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function ProductThumbnail({ product }: { product: Product }) {
  const firstImage = product.images[0]?.trim();
  if (!firstImage) {
    return (
      <div className="w-12 h-12 shrink-0 rounded-sm border border-border bg-muted/40 flex items-center justify-center text-muted-foreground">
        <ImageIcon className="w-4 h-4" />
      </div>
    );
  }
  return (
    <img
      src={firstImage}
      alt={product.name}
      loading="lazy"
      className="w-12 h-12 shrink-0 rounded-sm border border-border object-cover bg-muted/30"
    />
  );
}

export function AdminInventorySection({
  products,
  categories,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onToggleActive,
}: AdminInventorySectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [stockFilter, setStockFilter] = useState<StockFilter>('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('date_desc');

  const summary = useMemo(() => {
    let lowStock = 0;
    let soldOut = 0;
    let hidden = 0;
    for (const product of products) {
      const { status } = getInventoryStatus(product);
      if (status === 'low_stock') lowStock += 1;
      if (status === 'sold_out') soldOut += 1;
      if (!product.isActive) hidden += 1;
    }
    return { total: products.length, lowStock, soldOut, hidden };
  }, [products]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'ALL' ||
    stockFilter !== 'ALL' ||
    visibilityFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setStockFilter('ALL');
    setVisibilityFilter('ALL');
  };

  const toggleColumnSort = (column: SortColumn) => {
    setSortBy((current) => {
      if (column === 'date') {
        return current === 'date_desc' ? 'date_asc' : 'date_desc';
      }
      const asc = `${column}_asc` as SortOption;
      const desc = `${column}_desc` as SortOption;
      return current === asc ? desc : asc;
    });
  };

  const renderSortIcon = (column: SortColumn) => {
    const asc = `${column}_asc`;
    const desc = `${column}_desc`;
    if (sortBy === asc) return <ArrowUp className="w-3.5 h-3.5 text-foreground" />;
    if (sortBy === desc) return <ArrowDown className="w-3.5 h-3.5 text-foreground" />;
    return <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground/60" />;
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = products.filter((product) => {
      if (q) {
        const haystack = `${product.name} ${product.description} ${product.slug} ${product.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (
        categoryFilter !== 'ALL' &&
        product.category.trim().toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }

      if (stockFilter !== 'ALL') {
        const { status } = getInventoryStatus(product);
        if (status !== stockFilter) return false;
      }

      if (visibilityFilter === 'ACTIVE' && !product.isActive) return false;
      if (visibilityFilter === 'HIDDEN' && product.isActive) return false;

      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'date_desc':
          return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
        case 'date_asc':
          return getTimestamp(a.createdAt) - getTimestamp(b.createdAt);
        case 'category_asc': {
          const cmp = a.category.localeCompare(b.category, undefined, { sensitivity: 'base' });
          return cmp !== 0 ? cmp : a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        }
        case 'category_desc': {
          const cmp = b.category.localeCompare(a.category, undefined, { sensitivity: 'base' });
          return cmp !== 0 ? cmp : a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        }
        case 'name_asc':
          return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        case 'name_desc':
          return b.name.localeCompare(a.name, undefined, { sensitivity: 'base' });
        case 'stock_asc':
          return getAvailableStock(a) - getAvailableStock(b);
        case 'stock_desc':
          return getAvailableStock(b) - getAvailableStock(a);
        case 'price_asc':
          return a.price - b.price;
        case 'price_desc':
          return b.price - a.price;
        default:
          return 0;
      }
    });
  }, [products, searchQuery, categoryFilter, stockFilter, visibilityFilter, sortBy]);

  const isAllPillActive = stockFilter === 'ALL' && visibilityFilter === 'ALL';
  const isLowStockPillActive = stockFilter === 'low_stock' && visibilityFilter === 'ALL';
  const isSoldOutPillActive = stockFilter === 'sold_out' && visibilityFilter === 'ALL';
  const isHiddenPillActive = visibilityFilter === 'HIDDEN' && stockFilter === 'ALL';

  const summaryPills = [
    {
      label: 'All',
      count: summary.total,
      active: isAllPillActive,
      onClick: () => {
        setStockFilter('ALL');
        setVisibilityFilter('ALL');
      },
    },
    {
      label: 'Low Stock',
      count: summary.lowStock,
      active: isLowStockPillActive,
      onClick: () => {
        setVisibilityFilter('ALL');
        setStockFilter((prev) => (prev === 'low_stock' ? 'ALL' : 'low_stock'));
      },
    },
    {
      label: 'Sold Out',
      count: summary.soldOut,
      active: isSoldOutPillActive,
      onClick: () => {
        setVisibilityFilter('ALL');
        setStockFilter((prev) => (prev === 'sold_out' ? 'ALL' : 'sold_out'));
      },
    },
    {
      label: 'Hidden',
      count: summary.hidden,
      active: isHiddenPillActive,
      onClick: () => {
        setStockFilter('ALL');
        setVisibilityFilter((prev) => (prev === 'HIDDEN' ? 'ALL' : 'HIDDEN'));
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* Summary Pills + Add Product */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {summaryPills.map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={pill.onClick}
              className={cn(
                'min-h-[36px] px-3 py-1.5 rounded-sm border text-xs font-medium transition-colors inline-flex items-center gap-1.5',
                pill.active
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-background text-foreground border-border hover:bg-muted/60'
              )}
            >
              <span>{pill.label}</span>
              <span className="text-xs opacity-70 tabular-nums">{pill.count}</span>
            </button>
          ))}
        </div>

        <Button
          onClick={onAddProduct}
          className="min-h-[44px] rounded-sm text-xs uppercase tracking-wider gap-2 self-stretch sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </Button>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="min-h-[44px] pl-9 pr-9 rounded-sm text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="lg:col-span-2">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full min-h-[44px] rounded-sm text-xs">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="lg:col-span-2">
          <Select value={stockFilter} onValueChange={(v) => setStockFilter(v as StockFilter)}>
            <SelectTrigger className="w-full min-h-[44px] rounded-sm text-xs">
              <SelectValue placeholder="Stock Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Stock</SelectItem>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="low_stock">Low Stock</SelectItem>
              <SelectItem value="sold_out">Sold Out</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="lg:col-span-2">
          <Select
            value={visibilityFilter}
            onValueChange={(v) => setVisibilityFilter(v as VisibilityFilter)}
          >
            <SelectTrigger className="w-full min-h-[44px] rounded-sm text-xs">
              <SelectValue placeholder="Visibility" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Visibility</SelectItem>
              <SelectItem value="ACTIVE">Active Only</SelectItem>
              <SelectItem value="HIDDEN">Hidden Only</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="sm:col-span-2 lg:col-span-2">
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
            <SelectTrigger className="w-full min-h-[44px] rounded-sm text-xs">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              {SORT_LABELS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Results Count + Reset (only when filtered) */}
      {hasActiveFilters && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            <strong className="text-foreground">{filteredProducts.length}</strong> of{' '}
            <strong className="text-foreground">{products.length}</strong>{' '}
            {products.length === 1 ? 'product' : 'products'}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            Reset filters
          </Button>
        </div>
      )}

      {/* Empty States */}
      {filteredProducts.length === 0 ? (
        <Card className="rounded-sm shadow-none p-10 text-center space-y-3">
          <p className="text-xs text-muted-foreground">
            {products.length === 0 ? 'No products yet.' : 'No matching products.'}
          </p>
          {products.length === 0 ? (
            <Button
              size="sm"
              onClick={onAddProduct}
              className="min-h-[44px] rounded-sm text-xs uppercase tracking-wider gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Product</span>
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={resetFilters}
              className="min-h-[40px] rounded-sm text-xs"
            >
              Reset filters
            </Button>
          )}
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block rounded-sm shadow-none overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('name')}
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                    >
                      <span>Product</span>
                      {renderSortIcon('name')}
                    </button>
                  </TableHead>
                  <TableHead className="text-xs">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('category')}
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                    >
                      <span>Category</span>
                      {renderSortIcon('category')}
                    </button>
                  </TableHead>
                  <TableHead className="text-xs">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('price')}
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                    >
                      <span>Price</span>
                      {renderSortIcon('price')}
                    </button>
                  </TableHead>
                  <TableHead className="text-xs">Stock</TableHead>
                  <TableHead className="text-xs">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('stock')}
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                    >
                      <span>Available</span>
                      {renderSortIcon('stock')}
                    </button>
                  </TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                  <TableHead className="text-xs">
                    <button
                      type="button"
                      onClick={() => toggleColumnSort('date')}
                      className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                    >
                      <span>Added</span>
                      {renderSortIcon('date')}
                    </button>
                  </TableHead>
                  <TableHead className="text-xs">Active</TableHead>
                  <TableHead className="text-xs text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="max-w-[320px]">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductThumbnail product={product} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-foreground truncate">
                            {product.name}
                          </div>
                          {product.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                              {product.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {product.category}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      {formatPrice(product.price)}
                    </TableCell>
                    <TableCell className="text-xs">{product.stockCount}</TableCell>
                    <TableCell className="text-xs font-semibold">
                      {getAvailableStock(product)}
                    </TableCell>
                    <TableCell>
                      <InventoryBadge product={product} showAvailable />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatShortDate(product.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={product.isActive}
                        onCheckedChange={(checked) => onToggleActive(product, checked)}
                        aria-label={`Toggle ${product.name} active`}
                      />
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => onEditProduct(product)}
                        aria-label={`Edit ${product.name}`}
                        className="min-h-[44px] min-w-[44px]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => onDeleteProduct(product)}
                        aria-label={`Delete ${product.name}`}
                        className="min-h-[44px] min-w-[44px] text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filteredProducts.map((product) => (
              <Card key={product.id} className="rounded-sm shadow-none p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <ProductThumbnail product={product} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-foreground truncate">
                        {product.name}
                      </div>
                      {product.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {product.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        <span>{product.category}</span>
                        <span>•</span>
                        <span>{formatShortDate(product.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Switch
                      checked={product.isActive}
                      onCheckedChange={(checked) => onToggleActive(product, checked)}
                      aria-label={`Toggle ${product.name} active`}
                    />
                    <span className="text-xs text-muted-foreground">
                      {product.isActive ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <div className="text-xs font-semibold">{formatPrice(product.price)}</div>
                  <InventoryBadge product={product} showAvailable />
                </div>

                <p className="text-xs text-muted-foreground tabular-nums">
                  Stock: <span className="text-foreground font-medium">{product.stockCount}</span> ·
                  Available:{' '}
                  <span className="text-foreground font-semibold">
                    {getAvailableStock(product)}
                  </span>
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    variant="outline"
                    onClick={() => onEditProduct(product)}
                    className="min-h-[44px] rounded-sm text-xs gap-1.5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => onDeleteProduct(product)}
                    className="min-h-[44px] rounded-sm text-xs gap-1.5 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
