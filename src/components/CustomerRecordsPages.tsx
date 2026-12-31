import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Heart,
  ImagePlus,
  Printer,
  RotateCcw,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { printReceipt } from '../lib/printReceipt';
import {
  CONFIG,
  ComplaintRecord,
  OrderRecord,
  Product,
  TransactionRecord,
  apiFetch,
  formatNaira,
  getProductById,
  isValidNigerianPhone,
} from '../data/store';
import { AccountShell } from './AccountLayout';
import { ProductImage } from './BrandMark';

function getOrderStatusStyle(status: OrderRecord['status']): string {
  switch (status) {
    case 'Delivered':
    case 'Paid':
      return 'bg-[#FCE7EE] border-[#D13069] text-[#D13069]';
    case 'Cancelled':
    case 'Refunded':
      return 'bg-[#FCE7EE] border-[#9C1F4C] text-[#9C1F4C]';
    default:
      return 'bg-[#FFF6F9] border-[#F5C3D3] text-[#3A1626]';
  }
}

/* -------------------------------------------------------------------------- */
/* 1. Order History List & Detail Views                                       */
/* -------------------------------------------------------------------------- */

export const OrdersListPage: React.FC<{
  onNavigate: (hash: string) => void;
}> = ({ onNavigate }) => {
  const { orders } = useAuth();
  const [filter, setFilter] = useState<'All' | 'In progress' | 'Delivered' | 'Cancelled'>('All');

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (filter === 'All') return true;
      if (filter === 'Delivered') return o.status === 'Delivered';
      if (filter === 'Cancelled') {
        return o.status === 'Cancelled' || o.status === 'Refunded';
      }
      return (
        o.status !== 'Delivered' &&
        o.status !== 'Cancelled' &&
        o.status !== 'Refunded'
      );
    });
  }, [orders, filter]);

  return (
    <AccountShell
      activeSection="orders"
      onNavigate={onNavigate}
      title="Order History"
      subtitle="All orders placed with your account, newest first."
    >
      <div className="flex flex-wrap gap-2">
        {(['All', 'In progress', 'Delivered', 'Cancelled'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              filter === tab
                ? 'bg-[#D13069] text-white'
                : 'bg-[#FFF6F9] border border-[#F5C3D3] text-[#3A1626] hover:border-[#D13069]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-10 text-center space-y-4">
          <p className="font-display text-xl font-semibold text-[#3A1626]">
            No orders yet. Find something pretty.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/shop')}
            className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            Browse the shop
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const totalItems = order.items.reduce((s, i) => s + i.quantity, 0);
            return (
              <div
                key={order.orderNumber}
                className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={`#/orders/${order.orderNumber}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`#/orders/${order.orderNumber}`);
                      }}
                      className="font-display text-lg font-bold text-[#3A1626] hover:text-[#D13069]"
                    >
                      Order #{order.orderNumber}
                    </a>
                    <span
                      className={`px-2.5 py-0.5 rounded-md border text-xs font-medium ${getOrderStatusStyle(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#7C5666]">
                    {new Date(order.createdAt).toLocaleString('en-NG', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    · {totalItems} item{totalItems === 1 ? '' : 's'} · Flutterwave Ref:{' '}
                    {order.reference}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <span className="font-display text-xl font-bold text-[#D13069] tabular-nums">
                    {formatNaira(order.totalNaira)}
                  </span>
                  <a
                    href={`#/orders/${order.orderNumber}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`#/orders/${order.orderNumber}`);
                    }}
                    className="px-4 py-2 min-h-[40px] inline-flex items-center rounded-lg border border-[#F5C3D3] bg-[#FCE7EE]/60 hover:border-[#D13069] text-sm font-medium text-[#3A1626]"
                  >
                    View details
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AccountShell>
  );
};

export const OrderDetailPage: React.FC<{
  orderId: string;
  guestToken?: string;
  onNavigate: (hash: string) => void;
  onBuyAgain: (items: Array<{ product: Product; variant: string; quantity: number }>) => void;
}> = ({ orderId, guestToken, onNavigate, onBuyAgain }) => {
  const { user, orders, products, showToast, requestOrderCancellation } = useAuth();
  const [fetchedOrder, setFetchedOrder] = useState<OrderRecord | null>(null);
  const [guestEmail, setGuestEmail] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [loading, setLoading] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const localOrder = orders.find(
    (o) =>
      o.orderNumber.toLowerCase() === orderId.toLowerCase() ||
      o.reference.toLowerCase() === orderId.toLowerCase()
  );

  useEffect(() => {
    let active = true;
    async function load() {
      if (localOrder) {
        setFetchedOrder(localOrder);
        setLoading(false);
        return;
      }
      if (guestToken) {
        const res = await apiFetch<{ order: OrderRecord }>(
          `/orders/track/${encodeURIComponent(orderId)}?token=${encodeURIComponent(guestToken)}`
        );
        if (active && res.ok && res.data?.order) {
          setFetchedOrder(res.data.order);
          setLoading(false);
          return;
        }
      }
      if (user) {
        const res = await apiFetch<{ order: OrderRecord }>(
          `/me/orders/${encodeURIComponent(orderId)}`
        );
        if (active && res.ok && res.data?.order) {
          setFetchedOrder(res.data.order);
        }
      }
      if (active) setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [orderId, guestToken, localOrder, user]);

  const order = localOrder ?? fetchedOrder;

  const handleGuestLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ order: OrderRecord }>(
      `/orders/track/${encodeURIComponent(orderId)}?email=${encodeURIComponent(
        guestEmail.trim()
      )}`
    );
    if (!res.ok || !res.data?.order) {
      setLookupError(
        res.error ?? 'Could not find an order matching that number and email.'
      );
      return;
    }
    setLookupError('');
    setFetchedOrder(res.data.order);
  };

  if (loading) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-16 text-center text-sm text-[#7C5666]">
        Loading order details…
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-16 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-display text-3xl font-bold text-[#3A1626]">
            Order #{orderId}
          </h1>
          <p className="text-sm text-[#7C5666]">
            Enter the email address used at checkout to view this order receipt.
          </p>
        </div>

        <form
          onSubmit={handleGuestLookup}
          className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 space-y-4"
        >
          {lookupError && (
            <p role="alert" className="text-xs text-[#9C1F4C] font-medium">
              Error: {lookupError}
            </p>
          )}
          <div>
            <label
              htmlFor="guest-track-email"
              className="block text-sm font-medium text-[#3A1626] mb-1"
            >
              Checkout email
            </label>
            <input
              id="guest-track-email"
              type="email"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            View order
          </button>
        </form>
      </div>
    );
  }

  const timelineSteps = order.timeline ?? [
    {
      label: 'Paid',
      completed: order.status !== 'Pending payment' && order.status !== 'Cancelled',
      date: order.createdAt,
    },
    {
      label: 'Processing',
      completed: ['Processing', 'Shipped', 'Ready for pickup', 'Delivered'].includes(
        order.status
      ),
    },
    {
      label: 'Shipped',
      completed: ['Shipped', 'Ready for pickup', 'Delivered'].includes(order.status),
    },
    {
      label: 'Delivered',
      completed: order.status === 'Delivered',
    },
  ];

  const handleBuyAgain = () => {
    const resolved = order.items
      .map((item) => {
        const prod = getProductById(item.productId, products);
        if (!prod) return null;
        return { product: prod, variant: item.variant, quantity: item.quantity };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (resolved.length === 0) {
      showToast('Items in this order are no longer available');
      return;
    }
    onBuyAgain(resolved);
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <a
          href={user ? '#/orders' : '#/'}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(user ? '#/orders' : '#/');
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#7C5666] hover:text-[#D13069]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{user ? 'Back to order history' : 'Back to shop'}</span>
        </a>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleBuyAgain}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Buy again</span>
          </button>
          {['Pending payment', 'Paid', 'Processing'].includes(order.status) &&
            (user ? (
              <button
                type="button"
                onClick={() => {
                  setCancelError('');
                  setCancelOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-[#9C1F4C] text-sm font-medium cursor-pointer"
              >
                <span>Request cancellation</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate(`#/complaints?order=${order.orderNumber}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-[#9C1F4C] text-sm font-medium cursor-pointer"
              >
                <span>Request cancellation</span>
              </button>
            ))}
          <button
            type="button"
            onClick={() => onNavigate(`#/complaints?order=${order.orderNumber}`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-[#3A1626] text-sm font-medium cursor-pointer"
          >
            <span>Report a problem</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-[#3A1626] text-sm font-medium cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print receipt</span>
          </button>
        </div>
      </div>

      {cancelOpen && user && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (cancelling) return;
            setCancelling(true);
            setCancelError('');
            const res = await requestOrderCancellation(
              order.orderNumber,
              cancelReason.trim()
            );
            setCancelling(false);
            if (!res.ok || !res.order) {
              setCancelError(res.error || 'Could not submit cancellation request.');
              return;
            }
            setFetchedOrder(res.order);
            setCancelOpen(false);
            setCancelReason('');
          }}
          className="bg-[#FFF6F9] border border-[#D13069] rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#3A1626]">
                Cancel order #{order.orderNumber}?
              </h2>
              <p className="text-xs text-[#7C5666]">
                Because this order has not shipped yet, you can cancel it now and request your refund.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCancelOpen(false)}
              className="text-xs font-medium text-[#7C5666] hover:text-[#3A1626] cursor-pointer"
            >
              Close
            </button>
          </div>
          {cancelError && (
            <p role="alert" className="text-xs font-medium text-[#9C1F4C]">
              {cancelError}
            </p>
          )}
          <div>
            <label
              htmlFor="cancel-order-reason"
              className="block text-xs font-medium text-[#3A1626] mb-1"
            >
              Reason (optional)
            </label>
            <input
              id="cancel-order-reason"
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Changed mind, ordered wrong colour, or need to update address"
              className="w-full px-3.5 py-2 min-h-[42px] rounded-xl bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={cancelling}
            className="px-5 py-2.5 min-h-[42px] rounded-full bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            {cancelling ? 'Cancelling…' : 'Confirm cancellation'}
          </button>
        </form>
      )}

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F5C3D3] pb-5">
          <div>
            <p className="text-xs text-[#7C5666]">
              Placed{' '}
              {new Date(order.createdAt).toLocaleString('en-NG', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
            <h1 className="font-display text-3xl font-bold text-[#3A1626] mt-1">
              Order #{order.orderNumber}
            </h1>
            <p className="text-xs text-[#7C5666] mt-1">
              Flutterwave Reference: <strong className="text-[#3A1626]">{order.reference}</strong>
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-md border text-xs font-semibold ${getOrderStatusStyle(
              order.status
            )}`}
          >
            {order.status}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-[#F5C3D3] pb-5">
          {timelineSteps.map((step, i) => (
            <div
              key={`${step.label}-${i}`}
              className={`p-3 rounded-lg border text-sm ${
                step.completed
                  ? 'bg-[#FCE7EE] border-[#D13069] text-[#3A1626]'
                  : 'bg-[#FCE7EE]/30 border-[#F5C3D3] text-[#7C5666]'
              }`}
            >
              <p className="font-semibold">{step.label}</p>
              <p className="text-xs mt-0.5">
                {step.completed
                  ? step.date
                    ? new Date(step.date).toLocaleDateString('en-NG')
                    : 'Completed'
                  : 'Pending'}
              </p>
              {step.note && (
                <p className="text-[11px] text-[#7C5666] mt-1">{step.note}</p>
              )}
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#3A1626]">Items</h2>
          <ul className="divide-y divide-[#F5C3D3]">
            {order.items.map((item, idx) => {
              const prod = getProductById(item.productId, products);
              const img = item.image || prod?.image || '';
              return (
                <li
                  key={`${item.productId}-${idx}`}
                  className="py-3.5 flex items-center gap-4"
                >
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#F5C3D3] bg-[#FCE7EE] shrink-0">
                    <ProductImage
                      src={img}
                      alt={item.name}
                      titleFallback={item.name}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-semibold text-[#3A1626]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#7C5666]">
                      {item.variant} · Qty {item.quantity} ·{' '}
                      {formatNaira(item.unitPriceNaira)} each
                    </p>
                  </div>
                  <span className="font-display font-bold text-[#D13069] tabular-nums">
                    {formatNaira(item.lineTotalNaira)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-[#F5C3D3] pt-5">
          <div className="space-y-1.5 text-sm">
            <h3 className="font-display text-lg font-bold text-[#3A1626]">
              Delivery details
            </h3>
            <p className="font-medium text-[#3A1626]">
              {order.recipientName || order.customerName}
            </p>
            <p className="text-[#7C5666]">{order.recipientPhone || order.phone}</p>
            <p className="text-[#7C5666]">{order.deliveryZoneName}</p>
            <p className="text-[#3A1626]">{order.address}</p>
            {order.shippingDetails && (
              <div className="mt-2 pt-2 border-t border-[#F5C3D3] text-xs space-y-0.5">
                <p className="font-semibold text-[#9C1F4C]">
                  Courier: {order.shippingDetails.courier}
                </p>
                <p className="text-[#3A1626]">
                  Tracking / rider note: {order.shippingDetails.trackingNote}
                </p>
              </div>
            )}
            {order.status === 'Delivered' && order.items[0] && (
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    `#/product/${order.items[0].productId}?order=${encodeURIComponent(order.orderNumber)}`
                  )
                }
                className="mt-2 inline-block text-xs font-medium text-[#D13069] hover:underline cursor-pointer"
              >
                Leave a review for your order →
              </button>
            )}
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-[#7C5666]">
              <span>Subtotal</span>
              <span className="tabular-nums text-[#3A1626]">
                {formatNaira(order.subtotalNaira)}
              </span>
            </div>
            {Boolean(order.discountNaira) && (
              <div className="flex justify-between text-[#9C1F4C]">
                <span>
                  Discount{order.discountCode ? ` (${order.discountCode})` : ''}
                </span>
                <span className="tabular-nums">
                  -{formatNaira(order.discountNaira || 0)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#7C5666]">
              <span>Delivery fee</span>
              <span className="tabular-nums text-[#3A1626]">
                {order.deliveryFeeNaira === 0
                  ? 'Free'
                  : formatNaira(order.deliveryFeeNaira)}
              </span>
            </div>
            <div className="flex justify-between text-[#7C5666]">
              <span>Payment processing fee</span>
              <span className="tabular-nums text-[#3A1626]">
                {formatNaira(order.processing_fee ?? order.paystackFeeNaira)}
              </span>
            </div>
            <div className="flex justify-between items-baseline border-t border-[#F5C3D3] pt-2.5">
              <span className="font-semibold text-[#3A1626]">Total paid</span>
              <span className="font-display text-2xl font-bold text-[#D13069] tabular-nums">
                {formatNaira(order.totalNaira)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Wishlist Page                                                           */
/* -------------------------------------------------------------------------- */

export const WishlistPage: React.FC<{
  onNavigate: (hash: string) => void;
  onAddToCart: (product: Product, variant: string, qty: number) => void;
}> = ({ onNavigate, onAddToCart }) => {
  const { user, products, wishlistIds, toggleWishlist, showToast } = useAuth();

  const handleMoveAll = () => {
    let addedCount = 0;
    wishlistIds.forEach((id) => {
      const prod = getProductById(id, products);
      if (prod) {
        onAddToCart(prod, prod.variants?.[0] ?? 'Standard', 1);
        addedCount += 1;
      }
    });
    if (addedCount > 0) {
      showToast(`Moved ${addedCount} item${addedCount === 1 ? '' : 's'} to your bag`);
    }
  };

  const content = (
    <div className="space-y-6">
      {wishlistIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-[#7C5666]">
            {wishlistIds.length} saved item{wishlistIds.length === 1 ? '' : 's'}
          </p>
          <button
            type="button"
            onClick={handleMoveAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Move all to bag</span>
          </button>
        </div>
      )}

      {wishlistIds.length === 0 ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-10 text-center space-y-4">
          <Heart className="w-9 h-9 text-[#D13069] mx-auto" aria-hidden="true" />
          <p className="font-display text-xl font-semibold text-[#3A1626]">
            Nothing saved yet. Tap the heart on anything you love.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('#/shop')}
            className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            Browse the shop
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlistIds.map((productId) => {
            const product = getProductById(productId, products);
            if (!product) {
              return (
                <div
                  key={productId}
                  className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="font-display text-lg font-semibold text-[#3A1626]">
                      No longer available
                    </p>
                    <p className="text-xs text-[#7C5666]">
                      This item was removed from the shop.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(productId)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] text-sm font-medium text-[#9C1F4C] hover:border-[#D13069] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              );
            }

            return (
              <article
                key={product.id}
                className="flex flex-col bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl overflow-hidden"
              >
                <a
                  href={`#/product/${product.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`#/product/${product.id}`);
                  }}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#FCE7EE] block"
                >
                  <ProductImage
                    src={product.image}
                    alt={product.name}
                    titleFallback={product.name}
                  />
                </a>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-[#3A1626]">
                      {product.name}
                    </h3>
                    <p className="font-display text-lg font-bold text-[#D13069] tabular-nums">
                      {formatNaira(product.priceNaira)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#F5C3D3]">
                    <button
                      type="button"
                      onClick={() =>
                        onAddToCart(
                          product,
                          product.variants?.[0] ?? 'Standard',
                          1
                        )
                      }
                      className="flex-1 py-2.5 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
                    >
                      Add to bag
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label={`Remove ${product.name} from wishlist`}
                      className="px-3 py-2.5 min-h-[40px] rounded-lg border border-[#F5C3D3] hover:border-[#D13069] text-[#9C1F4C] text-sm font-medium cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );

  if (user) {
    return (
      <AccountShell
        activeSection="wishlist"
        onNavigate={onNavigate}
        title="Wishlist"
        subtitle="Products you saved with the heart button."
      >
        {content}
      </AccountShell>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="border-b border-[#F5C3D3] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-4xl font-bold text-[#3A1626]">
            Wishlist
          </h1>
          <p className="text-sm text-[#7C5666]">
            Saved locally on this device.{' '}
            <a
              href="#/login"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('#/login');
              }}
              className="text-[#D13069] underline"
            >
              Log in
            </a>{' '}
            to sync your wishlist with your account.
          </p>
        </div>
      </div>
      {content}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Transaction History Page                                                */
/* -------------------------------------------------------------------------- */

export const TransactionsPage: React.FC<{
  onNavigate: (hash: string) => void;
}> = ({ onNavigate }) => {
  const { transactions } = useAuth();
  const [statusFilter, setStatusFilter] = useState<'All' | TransactionRecord['status']>('All');
  const [rangeFilter, setRangeFilter] = useState<'all' | '7d' | '30d'>('all');
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);

  const filtered = useMemo(() => {
    const now = Date.now();
    return transactions.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (rangeFilter !== 'all') {
        const days = rangeFilter === '7d' ? 7 : 30;
        const diff = now - new Date(t.createdAt).getTime();
        if (diff > days * 24 * 60 * 60 * 1000) return false;
      }
      return true;
    });
  }, [transactions, statusFilter, rangeFilter]);

  return (
    <AccountShell
      activeSection="transactions"
      onNavigate={onNavigate}
      title="Transaction History"
      subtitle="Server-verified Flutterwave payments and refunds."
    >
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'All' | TransactionRecord['status'])
          }
          className="px-3.5 py-2 min-h-[40px] rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-sm text-[#3A1626]"
        >
          <option value="All">All statuses</option>
          <option value="Successful">Successful</option>
          <option value="Failed">Failed</option>
          <option value="Abandoned">Abandoned</option>
          <option value="Refunded">Refunded</option>
        </select>

        <select
          aria-label="Filter by date range"
          value={rangeFilter}
          onChange={(e) =>
            setRangeFilter(e.target.value as 'all' | '7d' | '30d')
          }
          className="px-3.5 py-2 min-h-[40px] rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-sm text-[#3A1626]"
        >
          <option value="all">All dates</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#7C5666]">
            No Flutterwave transactions match your filter yet.
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#F5C3D3] text-xs text-[#7C5666]">
                  <th className="py-3.5 px-4 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium">Flutterwave Reference</th>
                  <th className="py-3.5 px-4 font-medium">Order</th>
                  <th className="py-3.5 px-4 font-medium">Method</th>
                  <th className="py-3.5 px-4 font-medium text-right">Amount</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5C3D3]">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className="hover:bg-[#FCE7EE]/60 cursor-pointer"
                  >
                    <td className="py-3.5 px-4 text-[#7C5666]">
                      {new Date(tx.createdAt).toLocaleDateString('en-NG')}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#3A1626] tabular-nums">
                      {tx.reference}
                    </td>
                    <td className="py-3.5 px-4">
                      {tx.orderNumber ? (
                        <a
                          href={`#/orders/${tx.orderNumber}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            onNavigate(`#/orders/${tx.orderNumber}`);
                          }}
                          className="text-[#D13069] hover:underline"
                        >
                          #{tx.orderNumber}
                        </a>
                      ) : (
                        <span className="text-[#7C5666]">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#3A1626]">{tx.method}</td>
                    <td className="py-3.5 px-4 text-right font-display font-bold text-[#D13069] tabular-nums">
                      {formatNaira(tx.amountNaira)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-medium text-[#3A1626]">
                        {tx.status}
                      </span>
                      {tx.status === 'Failed' && (
                        <p className="text-[11px] text-[#9C1F4C]">
                          Try again or use another payment method
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {filtered.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => setSelectedTx(tx)}
                className="w-full text-left bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-2 cursor-pointer"
              >
                <div className="flex justify-between items-baseline">
                  <span className="font-medium text-sm text-[#3A1626]">
                    {tx.reference}
                  </span>
                  <span className="font-display font-bold text-[#D13069] tabular-nums">
                    {formatNaira(tx.amountNaira)}
                  </span>
                </div>
                <p className="text-xs text-[#7C5666]">
                  {new Date(tx.createdAt).toLocaleDateString('en-NG')} ·{' '}
                  {tx.method} · {tx.status}
                </p>
                {tx.status === 'Failed' && (
                  <p className="text-xs text-[#9C1F4C]">
                    Try again or use another payment method
                  </p>
                )}
              </button>
            ))}
          </div>
        </>
      )}

      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3A1626]/45"
          role="dialog"
          aria-modal="true"
          aria-label="Transaction receipt"
        >
          <div data-print-area="transaction-receipt" className="w-full max-w-md bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#3A1626]">
                Payment Receipt
              </h2>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                aria-label="Close receipt"
                className="p-2 text-[#7C5666] hover:text-[#D13069] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-sm border-t border-b border-[#F5C3D3] py-4">
              <div className="flex justify-between">
                <span className="text-[#7C5666]">Flutterwave Reference</span>
                <span className="font-medium text-[#3A1626]">
                  {selectedTx.reference}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7C5666]">Date</span>
                <span className="text-[#3A1626]">
                  {new Date(selectedTx.createdAt).toLocaleString('en-NG')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7C5666]">Method</span>
                <span className="text-[#3A1626]">{selectedTx.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#7C5666]">Status</span>
                <span className="font-medium text-[#3A1626]">
                  {selectedTx.status}
                </span>
              </div>
              {typeof selectedTx.discountNaira === 'number' &&
                selectedTx.discountNaira > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#7C5666]">Discount applied</span>
                    <span className="tabular-nums text-[#9C1F4C]">
                      -{formatNaira(selectedTx.discountNaira)}
                    </span>
                  </div>
                )}
              {typeof selectedTx.processing_fee === 'number' && (
                <div className="flex justify-between">
                  <span className="text-[#7C5666]">Payment processing fee</span>
                  <span className="tabular-nums text-[#3A1626]">
                    {formatNaira(selectedTx.processing_fee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#F5C3D3]">
                <span className="font-semibold text-[#3A1626]">Amount</span>
                <span className="font-display text-xl font-bold text-[#D13069] tabular-nums">
                  {formatNaira(selectedTx.amountNaira)}
                </span>
              </div>
            </div>

            <div className="no-print flex gap-3">
              <button
                type="button"
                onClick={() =>
                  printReceipt(document.querySelector<HTMLElement>('[data-print-area="transaction-receipt"]'))
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="flex-1 py-2.5 min-h-[40px] rounded-lg border border-[#F5C3D3] text-[#3A1626] text-sm font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AccountShell>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Complaints Page                                                         */
/* -------------------------------------------------------------------------- */

const PROBLEM_TYPES: ComplaintRecord['problemType'][] = [
  'Order not received',
  'Wrong or damaged item',
  'Delivery delay',
  'Payment problem',
  'Refund request',
  'Other',
];

export const ComplaintsPage: React.FC<{
  preselectedOrder?: string;
  onNavigate: (hash: string) => void;
}> = ({ preselectedOrder, onNavigate }) => {
  const {
    user,
    orders,
    complaints,
    uploadComplaintPhoto,
    submitComplaint,
    replyToComplaint,
  } = useAuth();

  const [problemType, setProblemType] =
    useState<ComplaintRecord['problemType']>('Wrong or damaged item');
  const [orderNumber, setOrderNumber] = useState(
    preselectedOrder || orders[0]?.orderNumber || ''
  );
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const [openThreadRef, setOpenThreadRef] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyPhotos, setReplyPhotos] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      if (!email) setEmail(user.email);
      if (!phone) setPhone(user.phone);
      if (!orderNumber && orders[0]?.orderNumber) {
        setOrderNumber(orders[0].orderNumber);
      }
    }
  }, [user, orders, email, phone, orderNumber]);

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'new' | 'reply'
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const existingCount = target === 'new' ? photos.length : replyPhotos.length;
    if (existingCount + files.length > 3) {
      setErrorMsg('Error: You can attach up to 3 photos.');
      return;
    }

    setUploading(true);
    setErrorMsg('');
    const uploadedUrls: string[] = [];
    for (const file of files) {
      const res = await uploadComplaintPhoto(file);
      if (!res.ok || !res.url) {
        setErrorMsg(`Error: ${res.error ?? 'Upload failed'}`);
        setUploading(false);
        return;
      }
      uploadedUrls.push(res.url);
    }
    setUploading(false);

    if (target === 'new') {
      setPhotos((prev) => [...prev, ...uploadedUrls].slice(0, 3));
    } else {
      setReplyPhotos((prev) => [...prev, ...uploadedUrls].slice(0, 3));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim()) {
      setErrorMsg(
        'Error: Select or enter the related order number or Flutterwave reference.'
      );
      return;
    }
    if (description.trim().length < 20) {
      setErrorMsg(
        'Error: Please tell us what happened in at least 20 characters.'
      );
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMsg('Error: Enter a valid contact email address.');
      return;
    }
    if (!phone.trim() || !isValidNigerianPhone(phone.trim())) {
      setErrorMsg('Error: Enter a valid Nigerian contact phone number.');
      return;
    }

    setErrorMsg('');
    const res = await submitComplaint({
      problemType,
      orderNumber,
      email,
      phone,
      description,
      photos,
    });
    if (!res.ok || !res.complaint) {
      setErrorMsg(`Error: ${res.error ?? 'Could not submit complaint.'}`);
      return;
    }
    setSubmittedRef(res.complaint.reference);
    setDescription('');
    setPhotos([]);
  };

  const openComplaint = complaints.find((c) => c.reference === openThreadRef);

  const bodyContent = (
    <div className="space-y-8">
      {submittedRef ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="w-7 h-7 text-[#D13069] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-[#3A1626]">
                Complaint received
              </h2>
              <p className="text-sm text-[#3A1626]">
                Reference: <strong className="text-[#D13069]">{submittedRef}</strong>
              </p>
              <p className="text-sm text-[#7C5666]">
                A copy has been sent to {email}. Our Abeokuta studio replies{' '}
                {CONFIG.complaintReplyEstimate}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubmittedRef(null)}
            className="px-5 py-2.5 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            Submit another complaint
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6 sm:p-8 space-y-4"
          noValidate
        >
          <h2 className="font-display text-2xl font-bold text-[#3A1626]">
            Report a problem
          </h2>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-[#FCE7EE] border border-[#9C1F4C]/30 text-sm text-[#9C1F4C] font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cmp-type"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Type of problem
              </label>
              <select
                id="cmp-type"
                value={problemType}
                onChange={(e) =>
                  setProblemType(e.target.value as ComplaintRecord['problemType'])
                }
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              >
                {PROBLEM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cmp-order"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                {user && orders.length > 0
                  ? 'Related order'
                  : 'Order number or Flutterwave reference'}
              </label>
              {user && orders.length > 0 ? (
                <select
                  id="cmp-order"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                >
                  <option value="">Select an order</option>
                  {orders.map((o) => (
                    <option key={o.orderNumber} value={o.orderNumber}>
                      #{o.orderNumber} — {formatNaira(o.totalNaira)} (
                      {new Date(o.createdAt).toLocaleDateString('en-NG')})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="cmp-order"
                  type="text"
                  placeholder="e.g. BMS-1042 or BAMS-..."
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                />
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="cmp-desc"
                className="block text-sm font-medium text-[#3A1626]"
              >
                What happened
              </label>
              <span className="text-xs text-[#7C5666] tabular-nums">
                {description.trim().length} / 20 min characters
              </span>
            </div>
            <textarea
              id="cmp-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share what happened so we can resolve it quickly..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#3A1626]">
              Photos (optional, up to 3 JPG or PNG, max 5 MB each)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {photos.map((src, idx) => (
                <div
                  key={`photo-${idx}`}
                  className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#F5C3D3]"
                >
                  <img
                    src={src}
                    alt={`Attachment ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label={`Remove photo ${idx + 1}`}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#3A1626]/80 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {photos.length < 3 && (
                <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-dashed border-[#D13069] text-sm font-medium text-[#D13069] hover:bg-[#FCE7EE] cursor-pointer">
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>{uploading ? 'Uploading…' : 'Add photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    multiple
                    disabled={uploading}
                    onChange={(e) => handlePhotoUpload(e, 'new')}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="cmp-email"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Contact email
              </label>
              <input
                id="cmp-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cmp-phone"
                className="block text-sm font-medium text-[#3A1626] mb-1"
              >
                Contact phone
              </label>
              <input
                id="cmp-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-[#3A1626] focus:border-[#D13069] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={uploading}
            className="px-6 py-3 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] disabled:opacity-70 text-white text-sm font-medium cursor-pointer"
          >
            Submit complaint
          </button>
        </form>
      )}

      {user && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#3A1626]">
            My complaints
          </h2>

          {complaints.length === 0 ? (
            <p className="text-sm text-[#7C5666] bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-6">
              You have no submitted complaints.
            </p>
          ) : (
            <div className="space-y-3">
              {complaints.map((c) => (
                <div
                  key={c.reference}
                  className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-lg font-bold text-[#3A1626]">
                        {c.reference} · {c.problemType}
                      </p>
                      <p className="text-xs text-[#7C5666]">
                        Order #{c.orderNumber} ·{' '}
                        {new Date(c.createdAt).toLocaleDateString('en-NG')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-0.5 rounded-md border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626]">
                        {c.status}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenThreadRef(
                            openThreadRef === c.reference ? null : c.reference
                          )
                        }
                        className="text-sm font-medium text-[#D13069] hover:text-[#9C1F4C] cursor-pointer"
                      >
                        {openThreadRef === c.reference ? 'Hide' : 'Open thread'}
                      </button>
                    </div>
                  </div>

                  {openComplaint?.reference === c.reference && (
                    <div className="border-t border-[#F5C3D3] pt-4 space-y-4">
                      <div className="space-y-3">
                        {c.messages.map((msg) => (
                          <div
                            key={msg.id}
                            className="p-3.5 rounded-lg bg-[#FCE7EE]/60 border border-[#F5C3D3] space-y-2"
                          >
                            <p className="text-xs font-medium text-[#7C5666]">
                              {msg.senderName} ·{' '}
                              {new Date(msg.createdAt).toLocaleString('en-NG')}
                            </p>
                            <p className="text-sm text-[#3A1626]">{msg.text}</p>
                            {msg.photos && msg.photos.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {msg.photos.map((img, i) => (
                                  <img
                                    key={`${msg.id}-p-${i}`}
                                    src={img}
                                    alt="Complaint attachment"
                                    className="w-16 h-16 rounded object-cover border border-[#F5C3D3]"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {c.status !== 'Closed' && (
                        <div className="space-y-3">
                          <textarea
                            rows={2}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write a reply..."
                            className="w-full px-3.5 py-2 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626] focus:border-[#D13069] focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D13069] cursor-pointer">
                              <ImagePlus className="w-4 h-4" aria-hidden="true" />
                              <span>
                                Add photo ({replyPhotos.length}/3)
                              </span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png"
                                multiple
                                disabled={uploading}
                                onChange={(e) => handlePhotoUpload(e, 'reply')}
                                className="sr-only"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={async () => {
                                await replyToComplaint(
                                  c.reference,
                                  replyText,
                                  replyPhotos
                                );
                                setReplyText('');
                                setReplyPhotos([]);
                              }}
                              className="px-4 py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
                            >
                              Send reply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (user) {
    return (
      <AccountShell
        activeSection="complaints"
        onNavigate={onNavigate}
        title="Help & Complaints"
        subtitle="Report an order issue or follow up on an existing request."
      >
        {bodyContent}
      </AccountShell>
    );
  }

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div className="border-b border-[#F5C3D3] pb-4 space-y-1">
        <h1 className="font-display text-4xl font-bold text-[#3A1626]">
          Help & Complaints
        </h1>
        <p className="text-sm text-[#7C5666]">
          Guests can report a problem using their order number or Flutterwave reference.
        </p>
      </div>
      {bodyContent}
    </div>
  );
};
