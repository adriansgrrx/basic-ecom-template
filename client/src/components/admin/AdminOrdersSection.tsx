import type { OrderChannel, OrderDTO, OrderStatus } from '@shared/types';
import { ArrowDown, ArrowUp, ArrowUpDown, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatPrice } from '@/lib/format';

type StatusFilter = 'ALL' | OrderStatus;
type ChannelFilter = 'ALL' | OrderChannel;
type DateRangeFilter = 'ALL' | 'TODAY' | '7D' | '30D';
type OrderSortOption =
  | 'date_desc'
  | 'date_asc'
  | 'total_desc'
  | 'total_asc'
  | 'status_asc'
  | 'status_desc'
  | 'customer_asc'
  | 'customer_desc'
  | 'items_desc'
  | 'items_asc';

type SortColumn = 'date' | 'total' | 'status' | 'customer' | 'items';

interface AdminOrdersSectionProps {
  orders: OrderDTO[];
  onManageOrder: (order: OrderDTO) => void;
  onRecordPhysicalOrder: () => void;
}

const STATUS_WORKFLOW_RANK: Record<OrderStatus, number> = {
  NEW_ORDER: 0,
  CONFIRMED: 1,
  PREPARING: 2,
  SHIPPED: 3,
  READY_FOR_PICKUP: 3,
  DELIVERED: 4,
  COMPLETED: 5,
  CANCELLED: 6,
};

const STATUS_LABELS: Record<OrderStatus, string> = {
  NEW_ORDER: 'New Order',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  SHIPPED: 'Shipped',
  READY_FOR_PICKUP: 'Ready for Pickup',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const SORT_LABELS: { value: OrderSortOption; label: string }[] = [
  { value: 'date_desc', label: 'Date Placed: Newest' },
  { value: 'date_asc', label: 'Date Placed: Oldest' },
  { value: 'total_desc', label: 'Total: High to Low' },
  { value: 'total_asc', label: 'Total: Low to High' },
  { value: 'status_asc', label: 'Status: Workflow Order' },
  { value: 'status_desc', label: 'Status: Reverse Order' },
  { value: 'customer_asc', label: 'Customer: A–Z' },
  { value: 'customer_desc', label: 'Customer: Z–A' },
  { value: 'items_desc', label: 'Items: Most to Fewest' },
  { value: 'items_asc', label: 'Items: Fewest to Most' },
];

function getItemCount(order: OrderDTO): number {
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

function getTimestamp(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function formatOrderDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function matchesDateRange(iso: string | undefined, range: DateRangeFilter): boolean {
  if (range === 'ALL') return true;
  const ts = getTimestamp(iso);
  if (!ts) return false;

  const now = new Date();
  if (range === 'TODAY') {
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return ts >= startOfDay;
  }

  const days = range === '7D' ? 7 : 30;
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return ts >= cutoff;
}

export function AdminOrdersSection({
  orders,
  onManageOrder,
  onRecordPhysicalOrder,
}: AdminOrdersSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('ALL');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('ALL');
  const [sortBy, setSortBy] = useState<OrderSortOption>('date_desc');

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'ALL' ||
    channelFilter !== 'ALL' ||
    dateRange !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setChannelFilter('ALL');
    setDateRange('ALL');
  };

  const toggleColumnSort = (column: SortColumn) => {
    setSortBy((current) => {
      if (column === 'date' || column === 'total' || column === 'items') {
        const desc = `${column}_desc` as OrderSortOption;
        const asc = `${column}_asc` as OrderSortOption;
        return current === desc ? asc : desc;
      }
      const asc = `${column}_asc` as OrderSortOption;
      const desc = `${column}_desc` as OrderSortOption;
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

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = orders.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false;
      }

      const channel = order.orderChannel ?? 'ONLINE';
      if (channelFilter !== 'ALL' && channel !== channelFilter) {
        return false;
      }

      if (!matchesDateRange(order.createdAt, dateRange)) {
        return false;
      }

      if (q) {
        const itemNames = order.items.map((item) => item.name).join(' ');
        const haystack = [
          order.orderNumber,
          channel,
          order.fulfillmentMethod ?? '',
          order.paymentMethod ?? '',
          order.customer.fullName,
          order.customer.mobile ?? '',
          order.customer.email ?? '',
          order.shippingAddress?.city ?? '',
          order.shippingAddress?.province ?? '',
          order.pickupSchedule ?? '',
          itemNames,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'date_desc':
          return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
        case 'date_asc':
          return getTimestamp(a.createdAt) - getTimestamp(b.createdAt);
        case 'total_desc':
          return b.total - a.total;
        case 'total_asc':
          return a.total - b.total;
        case 'status_asc': {
          const cmp = STATUS_WORKFLOW_RANK[a.status] - STATUS_WORKFLOW_RANK[b.status];
          return cmp !== 0 ? cmp : getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
        }
        case 'status_desc': {
          const cmp = STATUS_WORKFLOW_RANK[b.status] - STATUS_WORKFLOW_RANK[a.status];
          return cmp !== 0 ? cmp : getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
        }
        case 'customer_asc':
          return a.customer.fullName.localeCompare(b.customer.fullName, undefined, {
            sensitivity: 'base',
          });
        case 'customer_desc':
          return b.customer.fullName.localeCompare(a.customer.fullName, undefined, {
            sensitivity: 'base',
          });
        case 'items_desc':
          return getItemCount(b) - getItemCount(a);
        case 'items_asc':
          return getItemCount(a) - getItemCount(b);
        default:
          return 0;
      }
    });
  }, [orders, searchQuery, statusFilter, channelFilter, dateRange, sortBy]);

  return (
    <div className="space-y-4">
      {/* Header Action Bar */}
      <div className="flex items-center justify-end">
        <Button
          type="button"
          onClick={onRecordPhysicalOrder}
          className="min-h-[44px] rounded-sm text-xs font-semibold uppercase tracking-wider gap-2 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Record Physical Order</span>
        </Button>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order #, customer, mobile, item..."
            aria-label="Search orders"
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
          <Select value={channelFilter} onValueChange={(v) => setChannelFilter(v as ChannelFilter)}>
            <SelectTrigger className="w-full min-h-[44px] rounded-sm text-xs">
              <SelectValue placeholder="Channel" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Channels</SelectItem>
              <SelectItem value="ONLINE">Online</SelectItem>
              <SelectItem value="PHYSICAL">Physical</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="lg:col-span-2">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-full min-h-[44px] rounded-sm text-xs">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="NEW_ORDER">New Order</SelectItem>
              <SelectItem value="CONFIRMED">Confirmed</SelectItem>
              <SelectItem value="PREPARING">Preparing</SelectItem>
              <SelectItem value="SHIPPED">Shipped</SelectItem>
              <SelectItem value="READY_FOR_PICKUP">Ready for Pickup</SelectItem>
              <SelectItem value="DELIVERED">Delivered</SelectItem>
              <SelectItem value="COMPLETED">Completed</SelectItem>
              <SelectItem value="CANCELLED">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="lg:col-span-2">
          <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRangeFilter)}>
            <SelectTrigger className="w-full min-h-[44px] rounded-sm text-xs">
              <SelectValue placeholder="Date range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Time</SelectItem>
              <SelectItem value="TODAY">Today</SelectItem>
              <SelectItem value="7D">Last 7 Days</SelectItem>
              <SelectItem value="30D">Last 30 Days</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="sm:col-span-2 lg:col-span-2">
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as OrderSortOption)}>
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
            <strong className="text-foreground">{filteredOrders.length}</strong> of{' '}
            <strong className="text-foreground">{orders.length}</strong>{' '}
            {orders.length === 1 ? 'order' : 'orders'}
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

      {/* Scrollable Table */}
      <Card className="rounded-sm shadow-none overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs whitespace-nowrap">Order #</TableHead>
              <TableHead className="text-xs whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleColumnSort('customer')}
                  className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                >
                  <span>Customer</span>
                  {renderSortIcon('customer')}
                </button>
              </TableHead>
              <TableHead className="text-xs whitespace-nowrap">Mobile</TableHead>
              <TableHead className="text-xs whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleColumnSort('items')}
                  className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                >
                  <span>Items</span>
                  {renderSortIcon('items')}
                </button>
              </TableHead>
              <TableHead className="text-xs whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleColumnSort('total')}
                  className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                >
                  <span>Total</span>
                  {renderSortIcon('total')}
                </button>
              </TableHead>
              <TableHead className="text-xs whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleColumnSort('status')}
                  className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                >
                  <span>Status</span>
                  {renderSortIcon('status')}
                </button>
              </TableHead>
              <TableHead className="text-xs whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleColumnSort('date')}
                  className="inline-flex items-center gap-1 font-medium hover:text-foreground transition-colors"
                >
                  <span>Date</span>
                  {renderSortIcon('date')}
                </button>
              </TableHead>
              <TableHead className="text-xs text-right whitespace-nowrap">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredOrders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-10 text-xs text-muted-foreground">
                  <div className="space-y-2">
                    <p>{orders.length === 0 ? 'No orders yet.' : 'No matching orders.'}</p>
                    {hasActiveFilters && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={resetFilters}
                        className="min-h-[36px] rounded-sm text-xs"
                      >
                        Reset filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredOrders.map((order) => {
                const count = getItemCount(order);
                const isPhysical = order.orderChannel === 'PHYSICAL';
                const isPickup = order.fulfillmentMethod === 'PICKUP';
                return (
                  <TableRow
                    key={order.id}
                    tabIndex={0}
                    onClick={() => {
                      if (window.getSelection()?.toString()) return;
                      onManageOrder(order);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onManageOrder(order);
                      }
                    }}
                    className="cursor-pointer hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring transition-colors"
                  >
                    <TableCell className="text-xs whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{order.orderNumber}</span>
                        <span className="text-muted-foreground">
                          {isPhysical ? 'Physical' : isPickup ? 'Pickup' : 'Delivery'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap">
                      {order.customer.fullName}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      {order.customer.mobile || '—'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {count} {count === 1 ? 'item' : 'items'}
                    </TableCell>
                    <TableCell className="text-xs font-medium whitespace-nowrap">
                      {formatPrice(order.total)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge
                        variant={order.status === 'CANCELLED' ? 'destructive' : 'outline'}
                        className="rounded-sm text-xs uppercase"
                      >
                        {STATUS_LABELS[order.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatOrderDate(order.createdAt)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          onManageOrder(order);
                        }}
                        className="min-h-[44px] sm:min-h-[36px] text-xs rounded-sm"
                      >
                        Manage
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
