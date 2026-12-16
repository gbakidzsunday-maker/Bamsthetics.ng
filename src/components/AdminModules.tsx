import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ActivityLogEntry,
  AdminUserAccount,
  Category,
  ComplaintRecord,
  ComplaintStatus,
  CONFIG,
  CustomerAccount,
  DeliveryZone,
  DiscountCodeRecord,
  NewsletterSubscriber,
  OrderRecord,
  OrderStatus,
  Product,
  ReviewRecord,
  StoreSettings,
  TransactionRecord,
  apiFetch,
  formatNaira,
  uploadAdminImage,
} from '../data/store';
import { ProductImage } from './BrandMark';
import { ImageUploadField } from './ImageUploadField';

export type AdminRole = 'owner' | 'staff';

export interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

export const ConfirmModal: React.FC<{
  state: ConfirmState | null;
  onClose: () => void;
}> = ({ state, onClose }) => {
  const [busy, setBusy] = useState(false);
  if (!state) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3A1626]/45"
      role="dialog"
      aria-modal="true"
      aria-label={state.title}
    >
      <div className="w-full max-w-[440px] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-bold text-[#3A1626]">
          {state.title}
        </h2>
        <p className="text-sm text-[#3A1626] leading-relaxed">{state.message}</p>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-sm font-medium text-[#3A1626] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await state.onConfirm();
              } finally {
                setBusy(false);
                onClose();
              }
            }}
            className={`px-4 py-2 min-h-[40px] rounded-lg text-sm font-medium text-white cursor-pointer disabled:opacity-60 ${
              state.danger
                ? 'bg-[#9C1F4C] hover:bg-[#3A1626]'
                : 'bg-[#D13069] hover:bg-[#9C1F4C]'
            }`}
          >
            {busy ? 'Working…' : state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

function formatAgeLabel(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getOrderStatusBadge(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'bg-[#FCE7EE] border-[#D13069] text-[#9C1F4C]';
    case 'Cancelled':
    case 'Refunded':
      return 'bg-[#F5C3D3]/60 border-[#9C1F4C] text-[#9C1F4C]';
    case 'Pending payment':
      return 'bg-[#FFF6F9] border-[#F5C3D3] text-[#7C5666]';
    default:
      return 'bg-[#FFF6F9] border-[#D13069]/60 text-[#D13069]';
  }
}

/* -------------------------------------------------------------------------- */
/* 1. Overview Module                                                         */
/* -------------------------------------------------------------------------- */

interface OverviewData {
  todaysOrdersCount: number;
  todaysSalesNaira: number;
  waitingToPackCount: number;
  lowStockCount: number;
  lowStockProducts: Product[];
  openComplaintsCount: number;
  pendingReviewsCount: number;
  failedEmailsCount: number;
  failedEmailOrders: Array<{
    orderNumber: string;
    customerName: string;
    phone: string;
    email: string;
  }>;
}

export const AdminOverviewModule: React.FC<{
  onJumpToModule: (tab: string) => void;
}> = ({ onJumpToModule }) => {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<OverviewData>('/admin/overview');
    if (res.ok && res.data) {
      setData(res.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading || !data) {
    return (
      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-8 text-center text-sm text-[#7C5666]">
        Loading today’s studio snapshot…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#3A1626]">
            Studio overview
          </h2>
          <p className="text-sm text-[#7C5666]">
            Today’s orders, packing queue, stock alerts, and customer messages.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-xs font-medium text-[#3A1626] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#7C5666]">Today’s sales</p>
          <p className="font-display text-2xl font-bold text-[#D13069] tabular-nums">
            {formatNaira(data.todaysSalesNaira)}
          </p>
          <p className="text-xs text-[#7C5666]">
            {data.todaysOrdersCount} order(s) placed today
          </p>
        </div>

        <button
          type="button"
          onClick={() => onJumpToModule('orders')}
          className="text-left bg-[#FFF6F9] border border-[#F5C3D3] hover:border-[#D13069] rounded-xl p-4 space-y-1 cursor-pointer transition-colors"
        >
          <p className="text-xs text-[#7C5666]">Waiting to be packed</p>
          <p className="font-display text-2xl font-bold text-[#3A1626] tabular-nums">
            {data.waitingToPackCount}
          </p>
          <p className="text-xs text-[#D13069] font-medium">Open orders →</p>
        </button>

        <button
          type="button"
          onClick={() => onJumpToModule('products')}
          className="text-left bg-[#FFF6F9] border border-[#F5C3D3] hover:border-[#D13069] rounded-xl p-4 space-y-1 cursor-pointer transition-colors"
        >
          <p className="text-xs text-[#7C5666]">Low-stock items (≤ 5)</p>
          <p className="font-display text-2xl font-bold text-[#3A1626] tabular-nums">
            {data.lowStockCount}
          </p>
          <p className="text-xs text-[#D13069] font-medium">Review stock →</p>
        </button>

        <button
          type="button"
          onClick={() => onJumpToModule('complaints')}
          className="text-left bg-[#FFF6F9] border border-[#F5C3D3] hover:border-[#D13069] rounded-xl p-4 space-y-1 cursor-pointer transition-colors"
        >
          <p className="text-xs text-[#7C5666]">Open complaints</p>
          <p className="font-display text-2xl font-bold text-[#3A1626] tabular-nums">
            {data.openComplaintsCount}
          </p>
          <p className="text-xs text-[#D13069] font-medium">Reply to customers →</p>
        </button>

        <button
          type="button"
          onClick={() => onJumpToModule('reviews')}
          className="text-left bg-[#FFF6F9] border border-[#F5C3D3] hover:border-[#D13069] rounded-xl p-4 space-y-1 cursor-pointer transition-colors"
        >
          <p className="text-xs text-[#7C5666]">Reviews waiting approval</p>
          <p className="font-display text-2xl font-bold text-[#3A1626] tabular-nums">
            {data.pendingReviewsCount}
          </p>
          <p className="text-xs text-[#D13069] font-medium">Moderate reviews →</p>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-3">
          <h3 className="font-display text-lg font-bold text-[#3A1626]">
            Low stock & sold-out alerts
          </h3>
          {data.lowStockProducts.length === 0 ? (
            <p className="text-sm text-[#7C5666]">All products are well stocked.</p>
          ) : (
            <ul className="divide-y divide-[#F5C3D3] text-sm">
              {data.lowStockProducts.map((p) => {
                const minQty = Math.min(
                  ...Object.values(p.variantStock || { Standard: p.inStock ? 10 : 0 })
                );
                return (
                  <li
                    key={p.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <span className="font-medium text-[#3A1626] truncate">
                      {p.name}
                    </span>
                    <span className="text-xs font-semibold text-[#9C1F4C] shrink-0">
                      {!p.inStock || minQty <= 0 ? 'Out of stock' : `${minQty} left`}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-3">
          <h3 className="font-display text-lg font-bold text-[#3A1626]">
            Failed customer emails
          </h3>
          {data.failedEmailOrders.length === 0 ? (
            <p className="text-sm text-[#7C5666]">
              No failed order emails at the moment.
            </p>
          ) : (
            <ul className="divide-y divide-[#F5C3D3] text-sm">
              {data.failedEmailOrders.map((item) => (
                <li
                  key={item.orderNumber}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-medium text-[#3A1626]">
                      #{item.orderNumber} · {item.customerName}
                    </p>
                    <p className="text-xs text-[#7C5666]">
                      {item.email} · {item.phone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToModule('orders')}
                    className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] text-xs font-medium text-[#D13069] cursor-pointer"
                  >
                    Open order
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Products Module                                                         */
/* -------------------------------------------------------------------------- */

export const AdminProductsModule: React.FC<{
  categories: Category[];
  onCatalogChanged: () => Promise<void>;
  onCategoriesChanged?: () => Promise<void>;
  showToast: (msg: string) => void;
  askConfirm: (state: ConfirmState) => void;
}> = ({ categories, onCatalogChanged, onCategoriesChanged, showToast, askConfirm }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'price' | 'stock'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategorySlug, setBulkCategorySlug] = useState(
    categories[0]?.slug || 'bags-totes'
  );

  // Add / Edit Product modal state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [selectedCats, setSelectedCats] = useState<string[]>(['bags-totes']);
  const [showQuickCatForm, setShowQuickCatForm] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickCatCreating, setQuickCatCreating] = useState(false);
  const [priceNaira, setPriceNaira] = useState('12000');
  const [shortNote, setShortNote] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([
    '/src/assets/images/product_blush_tote_1796988962196.jpg',
  ]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [statusNote, setStatusNote] = useState('In Stock');
  const [variantLabel, setVariantLabel] = useState('Colour');
  const [variantRows, setVariantRows] = useState<Array<{ label: string; stock: number }>>([
    { label: 'Blush Pink', stock: 10 },
  ]);
  // Multi-group option combinations (Section 10.3)
  const [useMultiOptions, setUseMultiOptions] = useState(false);
  const [optionGroups, setOptionGroups] = useState<Array<{ name: string; valuesText: string }>>([
    { name: 'Colour', valuesText: 'Blush, Berry' },
    { name: 'Size', valuesText: 'Mini, Regular' },
  ]);
  const [optionVariants, setOptionVariants] = useState<
    Array<{
      id: string;
      options: Record<string, string>;
      priceNaira?: string;
      stock: number;
      image?: string;
    }>
  >([]);
  const [soldOutFlag, setSoldOutFlag] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [visible, setVisible] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ products: Product[] }>('/admin/products');
    if (res.ok && res.data?.products) {
      setProducts(res.data.products);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const regenerateCombinations = (
    groupsInput: Array<{ name: string; valuesText: string }>
  ) => {
    const cleanGroups = groupsInput
      .map((g) => ({
        name: g.name.trim(),
        values: g.valuesText
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
      }))
      .filter((g) => g.name && g.values.length > 0);

    if (cleanGroups.length === 0) {
      setOptionVariants([]);
      return;
    }

    const combos: Array<Record<string, string>> = [{}];
    for (const grp of cleanGroups) {
      const next: Array<Record<string, string>> = [];
      for (const existing of combos) {
        for (const val of grp.values) {
          next.push({ ...existing, [grp.name]: val });
        }
      }
      combos.splice(0, combos.length, ...next);
    }

    setOptionVariants((prev) =>
      combos.map((optMap, idx) => {
        const keySig = JSON.stringify(optMap);
        const matched = prev.find((p) => JSON.stringify(p.options) === keySig);
        return (
          matched || {
            id: `var-${idx + 1}-${Date.now().toString(36)}`,
            options: optMap,
            priceNaira: '',
            stock: 8,
            image: '',
          }
        );
      })
    );
  };

  const handleQuickCreateCategory = async () => {
    const trimmed = quickCatName.trim();
    if (!trimmed || quickCatCreating) return;
    setQuickCatCreating(true);
    const res = await apiFetch<{ category: Category }>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ name: trimmed, visible: true }),
    });
    setQuickCatCreating(false);
    if (!res.ok || !res.data?.category) {
      setFormError(res.error ?? 'Could not create category.');
      return;
    }
    const createdSlug = res.data.category.slug;
    setSelectedCats((prev) =>
      prev.includes(createdSlug) ? prev : [...prev, createdSlug]
    );
    setQuickCatName('');
    setShowQuickCatForm(false);
    if (onCategoriesChanged) await onCategoriesChanged();
    await onCatalogChanged();
    showToast(`Created category "${res.data.category.name}"`);
  };

  const openNewModal = () => {
    setEditingProduct(null);
    setName('');
    setSelectedCats([categories[0]?.slug || 'bags-totes']);
    setShowQuickCatForm(false);
    setQuickCatName('');
    setPriceNaira('12000');
    setShortNote('');
    setDescription('');
    setImages(['/src/assets/images/product_blush_tote_1796988962196.jpg']);
    setPhotoError('');
    setStatusNote('New Arrival');
    setVariantLabel('Option');
    setVariantRows([{ label: 'Blush Pink', stock: 12 }]);
    setUseMultiOptions(false);
    setOptionGroups([
      { name: 'Colour', valuesText: 'Blush, Berry' },
      { name: 'Size', valuesText: 'Mini, Regular' },
    ]);
    setOptionVariants([]);
    setSoldOutFlag(false);
    setFeatured(false);
    setVisible(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setSelectedCats(
      p.categories && p.categories.length > 0 ? p.categories : [p.categorySlug]
    );
    setShowQuickCatForm(false);
    setQuickCatName('');
    setPriceNaira(String(p.priceNaira));
    setShortNote(p.shortNote);
    setDescription(p.description);
    const imgs =
      p.images && p.images.length > 0
        ? p.images
        : [p.image, p.secondaryImage].filter((x): x is string => Boolean(x));
    setImages(imgs.length > 0 ? imgs : ['/src/assets/images/hero_bamsthetics_collection_1796988961552.jpg']);
    setPhotoError('');
    setStatusNote(p.statusNote || 'In Stock');
    setVariantLabel(p.variantLabel || 'Option');
    const vars = p.variants && p.variants.length > 0 ? p.variants : ['Standard'];
    setVariantRows(
      vars.map((v) => ({
        label: v,
        stock: p.variantStock?.[v] ?? (p.inStock === false ? 0 : 10),
      }))
    );
    const hasStructured = Boolean(p.options && p.options.length > 0 && p.optionVariants && p.optionVariants.length > 0);
    setUseMultiOptions(hasStructured);
    if (hasStructured && p.options && p.optionVariants) {
      setOptionGroups(
        p.options.map((g) => ({ name: g.name, valuesText: g.values.join(', ') }))
      );
      setOptionVariants(
        p.optionVariants.map((ov) => ({
          id: ov.id,
          options: ov.options,
          priceNaira: ov.priceNaira ? String(ov.priceNaira) : '',
          stock: ov.stock,
          image: ov.image || '',
        }))
      );
    } else {
      setOptionGroups([
        { name: 'Colour', valuesText: 'Blush, Berry' },
        { name: 'Size', valuesText: 'Mini, Regular' },
      ]);
      setOptionVariants([]);
    }
    setSoldOutFlag(Boolean(p.soldOut || p.inStock === false));
    setFeatured(Boolean(p.featured));
    setVisible(p.visible !== false);
    setFormError('');
    setModalOpen(true);
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setPhotoUploading(true);
    setPhotoError('');
    const failures: string[] = [];
    for (const file of files) {
      const res = await uploadAdminImage(file, 'products');
      if (res.ok && res.data) {
        const url = res.data.url;
        setImages((prev) => [...prev, url]);
      } else {
        failures.push(res.error ?? `${file.name} could not be uploaded.`);
      }
    }
    setPhotoUploading(false);
    if (failures.length > 0) setPhotoError(failures.join(' '));
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const tmp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = tmp;
      return copy;
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numPrice = Number(priceNaira);
    if (!name.trim() || Number.isNaN(numPrice) || numPrice <= 0) {
      setFormError('Enter a product name and a price in Naira.');
      return;
    }

    let payloadOptions: Product['options'];
    let payloadOptionVariants: Product['optionVariants'];
    let variantsList: string[] = [];
    const variantStock: Record<string, number> = {};
    let anyStock = false;

    if (useMultiOptions) {
      const cleanGroups = optionGroups
        .map((g) => ({
          name: g.name.trim(),
          values: g.valuesText
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
        }))
        .filter((g) => g.name && g.values.length > 0);
      if (cleanGroups.length === 0 || optionVariants.length === 0) {
        setFormError('Generate at least one option combination before saving.');
        return;
      }
      payloadOptions = cleanGroups;
      payloadOptionVariants = optionVariants.map((ov) => ({
        id: ov.id,
        options: ov.options,
        priceNaira: ov.priceNaira && Number(ov.priceNaira) > 0 ? Math.round(Number(ov.priceNaira)) : undefined,
        stock: Math.max(0, Number(ov.stock || 0)),
        image: ov.image?.trim() || undefined,
      }));
      variantsList = payloadOptionVariants.map((ov) => Object.values(ov.options).join(' · '));
      payloadOptionVariants.forEach((ov) => {
        variantStock[Object.values(ov.options).join(' · ')] = ov.stock;
      });
      anyStock = !soldOutFlag && payloadOptionVariants.some((ov) => ov.stock > 0);
    } else {
      const cleanVariants = variantRows
        .map((r) => ({ label: r.label.trim(), stock: Math.max(0, Number(r.stock || 0)) }))
        .filter((r) => r.label.length > 0);
      if (cleanVariants.length === 0) {
        setFormError('Add at least one option (e.g. Blush Pink or Standard).');
        return;
      }
      cleanVariants.forEach((v) => {
        variantStock[v.label] = v.stock;
      });
      variantsList = cleanVariants.map((v) => v.label);
      anyStock = !soldOutFlag && cleanVariants.some((v) => v.stock > 0);
      payloadOptions = [];
      payloadOptionVariants = [];
    }

    setSaving(true);
    const payload = {
      name: name.trim(),
      categorySlug: selectedCats[0] || categories[0]?.slug || 'bags-totes',
      categories: selectedCats.length > 0 ? selectedCats : [categories[0]?.slug || 'bags-totes'],
      priceNaira: Math.round(numPrice),
      shortNote: shortNote.trim() || description.trim().slice(0, 90),
      description: description.trim() || shortNote.trim(),
      images,
      image: images[0],
      statusNote: anyStock ? statusNote.trim() || 'In Stock' : 'Sold Out',
      variantLabel: variantLabel.trim() || 'Option',
      variants: variantsList,
      variantStock,
      options: payloadOptions,
      optionVariants: payloadOptionVariants,
      soldOut: soldOutFlag || !anyStock,
      featured,
      visible,
      inStock: anyStock,
    };

    const res = editingProduct
      ? await apiFetch<{ product: Product }>(
          `/admin/products/${encodeURIComponent(editingProduct.id)}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        )
      : await apiFetch<{ product: Product }>('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Could not save product.');
      return;
    }
    setModalOpen(false);
    await loadProducts();
    await onCatalogChanged();
    showToast(editingProduct ? `Saved ${payload.name}` : `Added ${payload.name}`);
  };

  const handleBulkAction = async (
    action: 'hide' | 'show' | 'sold_out' | 'change_category' | 'add_to_category'
  ) => {
    if (selectedIds.length === 0) return;
    const res = await apiFetch<{ updatedCount: number }>('/admin/products/bulk', {
      method: 'POST',
      body: JSON.stringify({
        productIds: selectedIds,
        action,
        categorySlug:
          action === 'change_category' || action === 'add_to_category'
            ? bulkCategorySlug
            : undefined,
      }),
    });
    if (res.ok) {
      setSelectedIds([]);
      await loadProducts();
      await onCatalogChanged();
      if (onCategoriesChanged) await onCategoriesChanged();
      showToast(`Updated ${res.data?.updatedCount ?? 0} item(s)`);
    }
  };

  const totalStockOf = (p: Product) => {
    const vals = Object.values(p.variantStock || {});
    if (vals.length > 0) return vals.reduce((s, n) => s + n, 0);
    return p.inStock === false ? 0 : 10;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.categorySlug.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'price') return (a.priceNaira - b.priceNaira) * mul;
      if (sortBy === 'stock') return (totalStockOf(a) - totalStockOf(b)) * mul;
      return a.name.localeCompare(b.name) * mul;
    });
  }, [products, search, sortBy, sortDir]);

  const toggleSort = (col: 'name' | 'price' | 'stock') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#3A1626]">
            Products ({products.length})
          </h2>
          <p className="text-sm text-[#7C5666]">
            Add items, adjust option stock, reorder photos, or feature pieces on the home page.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add product</span>
        </button>
      </div>

      {/* Search & Bulk Actions */}
      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#7C5666] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by name or category"
              className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
            />
          </div>
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#9C1F4C]">
                {selectedIds.length} selected:
              </span>
              <button
                type="button"
                onClick={() => handleBulkAction('hide')}
                className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] cursor-pointer"
              >
                Hide
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('show')}
                className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] cursor-pointer"
              >
                Show
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('sold_out')}
                className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#9C1F4C] cursor-pointer"
              >
                Mark sold out
              </button>
              <select
                value={bulkCategorySlug}
                onChange={(e) => setBulkCategorySlug(e.target.value)}
                aria-label="Bulk category"
                className="px-2.5 py-1.5 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleBulkAction('change_category')}
                className="px-3 py-1.5 rounded-lg bg-[#D13069] text-white text-xs font-medium cursor-pointer"
              >
                Move category
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('add_to_category')}
                className="px-3 py-1.5 rounded-lg border border-[#D13069] bg-[#FFF6F9] text-[#D13069] text-xs font-medium cursor-pointer"
              >
                Add to category
              </button>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#7C5666]">Loading products…</p>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#F5C3D3] bg-[#FCE7EE]/60 text-xs text-[#7C5666]">
                  <th className="p-3 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all products"
                      checked={filtered.length > 0 && selectedIds.length === filtered.length}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? filtered.map((p) => p.id) : [])
                      }
                      className="accent-[#D13069]"
                    />
                  </th>
                  <th className="p-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="font-semibold text-[#3A1626] cursor-pointer"
                    >
                      Product {sortBy === 'name' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th className="p-3">Category</th>
                  <th className="p-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('price')}
                      className="font-semibold text-[#3A1626] cursor-pointer"
                    >
                      Price {sortBy === 'price' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th className="p-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('stock')}
                      className="font-semibold text-[#3A1626] cursor-pointer"
                    >
                      Stock {sortBy === 'stock' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </button>
                  </th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5C3D3]">
                {filtered.map((p) => {
                  const stockTotal = totalStockOf(p);
                  return (
                    <tr key={p.id} className="hover:bg-[#FCE7EE]/35">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.name}`}
                          checked={selectedIds.includes(p.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id)
                            )
                          }
                          className="accent-[#D13069]"
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-12 rounded-lg overflow-hidden border border-[#F5C3D3] shrink-0">
                            <ProductImage src={p.image} alt={p.name} titleFallback={p.name} />
                          </div>
                          <div>
                            <p className="font-medium text-[#3A1626]">{p.name}</p>
                            <p className="text-xs text-[#7C5666]">
                              {p.featured ? 'Featured on home · ' : ''}
                              {p.visible === false ? 'Hidden' : 'Visible'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-xs text-[#7C5666]">
                        {categories.find((c) => c.slug === p.categorySlug)?.name ||
                          p.categorySlug}
                      </td>
                      <td className="p-3 font-medium text-[#D13069] tabular-nums">
                        {formatNaira(p.priceNaira)}
                      </td>
                      <td className="p-3 tabular-nums">
                        <span
                          className={`text-xs font-medium ${
                            stockTotal <= 5 ? 'text-[#9C1F4C]' : 'text-[#3A1626]'
                          }`}
                        >
                          {stockTotal} units
                        </span>
                      </td>
                      <td className="p-3 text-xs text-[#7C5666]">
                        {p.inStock === false ? 'Sold Out' : p.statusNote}
                      </td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-xs font-medium text-[#3A1626] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            askConfirm({
                              title: `Delete ${p.name}?`,
                              message:
                                `Remove "${p.name}" from the storefront catalog? Past orders containing this item remain intact.`,
                              confirmLabel: 'Delete product',
                              danger: true,
                              onConfirm: async () => {
                                const res = await apiFetch(
                                  `/admin/products/${encodeURIComponent(p.id)}`,
                                  { method: 'DELETE' }
                                );
                                if (res.ok) {
                                  await loadProducts();
                                  await onCatalogChanged();
                                  showToast(`Deleted ${p.name}`);
                                }
                              },
                            })
                          }
                          aria-label={`Delete ${p.name}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#F5C3D3] text-[#9C1F4C] hover:border-[#9C1F4C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {filtered.map((p) => (
              <div
                key={p.id}
                className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(p.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked
                          ? [...prev, p.id]
                          : prev.filter((id) => id !== p.id)
                      )
                    }
                    className="mt-1 accent-[#D13069] w-4 h-4"
                  />
                  <div className="w-14 h-16 rounded-lg overflow-hidden border border-[#F5C3D3] shrink-0">
                    <ProductImage src={p.image} alt={p.name} titleFallback={p.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-[#3A1626]">{p.name}</p>
                    <p className="text-sm font-semibold text-[#D13069] tabular-nums">
                      {formatNaira(p.priceNaira)}
                    </p>
                    <p className="text-xs text-[#7C5666]">
                      {totalStockOf(p)} in stock · {p.visible === false ? 'Hidden' : 'Visible'}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(p)}
                    className="flex-1 py-2.5 min-h-[42px] rounded-lg bg-[#D13069] text-white text-sm font-medium cursor-pointer"
                  >
                    Edit product
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete ${p.name}?`,
                        message: `Remove "${p.name}" from the storefront catalog?`,
                        confirmLabel: 'Delete product',
                        danger: true,
                        onConfirm: async () => {
                          const res = await apiFetch(
                            `/admin/products/${encodeURIComponent(p.id)}`,
                            { method: 'DELETE' }
                          );
                          if (res.ok) {
                            await loadProducts();
                            await onCatalogChanged();
                            showToast(`Deleted ${p.name}`);
                          }
                        },
                      })
                    }
                    className="px-4 py-2.5 min-h-[42px] rounded-lg border border-[#F5C3D3] text-[#9C1F4C] text-sm font-medium cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Product Add/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3A1626]/45 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? `Edit ${editingProduct.name}` : 'Add product'}
        >
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-[680px] max-h-[92vh] overflow-y-auto bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#F5C3D3] pb-3">
              <h2 className="font-display text-2xl font-bold text-[#3A1626]">
                {editingProduct ? `Edit ${editingProduct.name}` : 'Add new product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg border border-[#F5C3D3] text-[#3A1626] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <p role="alert" className="text-sm text-[#9C1F4C] font-medium">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3A1626] mb-1">
                  Product name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3A1626] mb-1">
                  Price (₦)
                </label>
                <input
                  type="number"
                  min={100}
                  value={priceNaira}
                  onChange={(e) => setPriceNaira(e.target.value)}
                  className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-[#3A1626]">
                  Categories (first checked is main category)
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickCatForm((v) => !v)}
                  className="text-xs font-medium text-[#D13069] hover:underline cursor-pointer"
                >
                  + New category
                </button>
              </div>
              {showQuickCatForm && (
                <div className="mb-2.5 flex items-center gap-2 p-2.5 rounded-lg bg-[#FCE7EE] border border-[#F5C3D3]">
                  <input
                    type="text"
                    value={quickCatName}
                    onChange={(e) => setQuickCatName(e.target.value)}
                    placeholder="New category name (e.g. Gift Sets)"
                    className="flex-1 px-2.5 py-1.5 rounded bg-[#FFF6F9] border border-[#F5C3D3] text-xs text-[#3A1626]"
                  />
                  <button
                    type="button"
                    disabled={quickCatCreating || !quickCatName.trim()}
                    onClick={handleQuickCreateCategory}
                    className="px-3 py-1.5 rounded bg-[#D13069] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    {quickCatCreating ? 'Saving…' : 'Create & tick'}
                  </button>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const checked = selectedCats.includes(cat.slug);
                  return (
                    <label
                      key={cat.slug}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                        checked
                          ? 'bg-[#FCE7EE] border-[#D13069] text-[#3A1626]'
                          : 'bg-[#FFF6F9] border-[#F5C3D3] text-[#7C5666]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedCats((prev) => [...prev, cat.slug]);
                          } else {
                            setSelectedCats((prev) =>
                              prev.filter((s) => s !== cat.slug)
                            );
                          }
                        }}
                        className="accent-[#D13069]"
                      />
                      <span>{cat.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3A1626] mb-1">
                  Badge / Label
                </label>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Best Seller, New Arrival, Limited"
                  className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3A1626] mb-1">
                  Short tagline
                </label>
                <input
                  type="text"
                  value={shortNote}
                  onChange={(e) => setShortNote(e.target.value)}
                  className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                Full description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              />
            </div>

            {/* Photos + Reorder */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#3A1626]">
                Product photos (first image is main card photo)
              </label>
              <div className="space-y-2">
                {images.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="flex items-center gap-2 p-2 rounded-lg bg-[#FCE7EE]/40 border border-[#F5C3D3]"
                  >
                    <div className="w-10 h-11 rounded overflow-hidden border border-[#F5C3D3] shrink-0">
                      <ProductImage src={url} alt={`Photo ${idx + 1}`} titleFallback={name || 'Photo'} />
                    </div>
                    <span
                      title={url}
                      className="flex-1 min-w-0 truncate px-2.5 py-1.5 text-xs text-[#7C5666]"
                    >
                      {url.split('/').pop() || url}
                    </span>
                    <button
                      type="button"
                      onClick={() => moveImage(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move photo up"
                      className="p-1.5 rounded border border-[#F5C3D3] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImage(idx, 1)}
                      disabled={idx === images.length - 1}
                      aria-label="Move photo down"
                      className="p-1.5 rounded border border-[#F5C3D3] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove photo"
                        className="p-1.5 rounded border border-[#F5C3D3] text-[#9C1F4C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => void handlePhotoFiles(e.target.files)}
                />
                <button
                  type="button"
                  disabled={photoUploading}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] disabled:opacity-60 cursor-pointer"
                >
                  {photoUploading ? 'Uploading…' : 'Upload photos'}
                </button>
                <span className="text-[11px] text-[#7C5666]">
                  JPG, PNG or WebP, up to 5 MB each
                </span>
              </div>
              {photoError && (
                <p role="alert" className="text-xs text-[#9C1F4C]">
                  {photoError}
                </p>
              )}
            </div>

            {/* Variants + Per-option Stock or Multi-group Matrix */}
            <div className="space-y-3 border border-[#F5C3D3] rounded-xl p-3.5 bg-[#FCE7EE]/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#3A1626]">
                  Product options & stock
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#3A1626] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useMultiOptions}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setUseMultiOptions(next);
                      if (next && optionVariants.length === 0) {
                        regenerateCombinations(optionGroups);
                      }
                    }}
                    className="accent-[#D13069]"
                  />
                  <span>Use multiple option groups (e.g. Colour + Size)</span>
                </label>
              </div>

              {!useMultiOptions ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#7C5666]">
                      Option group label:
                    </span>
                    <input
                      type="text"
                      value={variantLabel}
                      onChange={(e) => setVariantLabel(e.target.value)}
                      placeholder="Option label (e.g. Colour)"
                      className="px-2.5 py-1 rounded bg-[#FFF6F9] border border-[#F5C3D3] text-xs text-[#3A1626]"
                    />
                  </div>
                  <div className="space-y-2">
                    {variantRows.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={row.label}
                          onChange={(e) =>
                            setVariantRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, label: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Option name (e.g. Blush Pink)"
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-xs text-[#3A1626]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={row.stock}
                          onChange={(e) =>
                            setVariantRows((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, stock: Number(e.target.value) } : r
                              )
                            )
                          }
                          aria-label="Option stock quantity"
                          className="w-24 px-2.5 py-1.5 rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-xs text-[#3A1626]"
                        />
                        {variantRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setVariantRows((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 rounded border border-[#F5C3D3] text-[#9C1F4C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setVariantRows((prev) => [...prev, { label: '', stock: 10 }])
                    }
                    className="text-xs font-medium text-[#D13069] hover:underline cursor-pointer"
                  >
                    + Add option
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-2">
                    {optionGroups.map((grp, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={grp.name}
                          onChange={(e) =>
                            setOptionGroups((prev) =>
                              prev.map((g, i) =>
                                i === idx ? { ...g, name: e.target.value } : g
                              )
                            )
                          }
                          placeholder="Group (e.g. Colour)"
                          className="col-span-4 px-2.5 py-1.5 rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-xs"
                        />
                        <input
                          type="text"
                          value={grp.valuesText}
                          onChange={(e) =>
                            setOptionGroups((prev) =>
                              prev.map((g, i) =>
                                i === idx ? { ...g, valuesText: e.target.value } : g
                              )
                            )
                          }
                          placeholder="Comma-separated values (e.g. Blush, Berry)"
                          className="col-span-7 px-2.5 py-1.5 rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-xs"
                        />
                        {optionGroups.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setOptionGroups((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="col-span-1 p-1.5 rounded border border-[#F5C3D3] text-[#9C1F4C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setOptionGroups((prev) => [
                          ...prev,
                          { name: 'Size', valuesText: 'Mini, Regular' },
                        ])
                      }
                      className="text-xs font-medium text-[#D13069] hover:underline cursor-pointer"
                    >
                      + Add option group
                    </button>
                    <button
                      type="button"
                      onClick={() => regenerateCombinations(optionGroups)}
                      className="px-3 py-1 rounded-lg bg-[#D13069] text-white text-xs font-medium cursor-pointer"
                    >
                      Generate combinations
                    </button>
                  </div>

                  {optionVariants.length > 0 && (
                    <div className="space-y-1.5 pt-1 max-h-56 overflow-y-auto">
                      {optionVariants.map((ov, idx) => (
                        <div
                          key={ov.id}
                          className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-xs"
                        >
                          <span className="col-span-4 font-medium text-[#3A1626] truncate">
                            {Object.values(ov.options).join(' · ')}
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={ov.stock}
                            onChange={(e) =>
                              setOptionVariants((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, stock: Number(e.target.value) } : row
                                )
                              )
                            }
                            placeholder="Stock"
                            title="Stock quantity"
                            className="col-span-2 px-2 py-1 rounded bg-[#FCE7EE]/45 border border-[#F5C3D3]"
                          />
                          <input
                            type="number"
                            min={0}
                            value={ov.priceNaira || ''}
                            onChange={(e) =>
                              setOptionVariants((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, priceNaira: e.target.value } : row
                                )
                              )
                            }
                            placeholder="Price ₦ (opt)"
                            title="Optional variant price"
                            className="col-span-3 px-2 py-1 rounded bg-[#FCE7EE]/45 border border-[#F5C3D3]"
                          />
                          <div className="col-span-3">
                            <ImageUploadField
                              compact
                              folder="variants"
                              value={ov.image || ''}
                              onChange={(url) =>
                                setOptionVariants((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, image: url } : row
                                  )
                                )
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-[#3A1626] cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="accent-[#D13069]"
                />
                <span>Feature on home page</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[#3A1626] cursor-pointer">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                  className="accent-[#D13069]"
                />
                <span>Visible on storefront</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[#9C1F4C] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={soldOutFlag}
                  onChange={(e) => setSoldOutFlag(e.target.checked)}
                  className="accent-[#9C1F4C]"
                />
                <span>Mark as sold out</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#F5C3D3]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 min-h-[42px] rounded-lg border border-[#F5C3D3] text-sm font-medium text-[#3A1626] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 min-h-[42px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving…' : editingProduct ? 'Save product' : 'Add product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Orders Module (Section 9.3 Workflow)                                    */
/* -------------------------------------------------------------------------- */

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending payment',
  'Paid',
  'Processing',
  'Shipped',
  'Ready for pickup',
  'Delivered',
  'Cancelled',
  'Refunded',
];

const STATUS_ORDER_RANK: Record<string, number> = {
  'Pending payment': 0,
  Paid: 1,
  Processing: 2,
  Shipped: 3,
  'Ready for pickup': 3,
  Delivered: 4,
  Cancelled: 5,
  Refunded: 6,
};

function getSmartNextStatus(order: OrderRecord): OrderStatus | null {
  const isPickup = order.deliveryZoneName.toLowerCase().includes('pickup');
  if (order.status === 'Paid') return 'Processing';
  if (order.status === 'Processing') {
    return isPickup ? 'Ready for pickup' : 'Shipped';
  }
  if (order.status === 'Shipped' || order.status === 'Ready for pickup') {
    return 'Delivered';
  }
  return null;
}

export const AdminOrdersModule: React.FC<{
  role: AdminRole;
  globalSearch: string;
  showToast: (msg: string) => void;
  askConfirm: (state: ConfirmState) => void;
}> = ({ role, globalSearch, showToast, askConfirm }) => {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paidFilter, setPaidFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');

  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<'Processing' | 'Shipped' | 'Delivered'>('Processing');
  const [bulkCourier, setBulkCourier] = useState('');
  const [bulkTracking, setBulkTracking] = useState('');
  const [bulkSendEmail, setBulkSendEmail] = useState(true);

  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [privateNoteDraft, setPrivateNoteDraft] = useState('');

  // Status update modal state
  const [statusModalOrder, setStatusModalOrder] = useState<OrderRecord | null>(null);
  const [targetStatus, setTargetStatus] = useState<OrderStatus>('Processing');
  const [courier, setCourier] = useState('');
  const [trackingNote, setTrackingNote] = useState('');
  const [reason, setReason] = useState('');
  const [customerMessage, setCustomerMessage] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [statusError, setStatusError] = useState('');

  const [emailPreview, setEmailPreview] = useState<{
    subject: string;
    recipientEmail: string;
    body: string;
  } | null>(null);

  const effectiveQuery = search.trim() || globalSearch.trim();

  const loadOrders = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (effectiveQuery) params.set('q', effectiveQuery);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (paidFilter !== 'all') params.set('paid', paidFilter);
    if (dateFilter !== 'all') params.set('date', dateFilter);

    const res = await apiFetch<{ orders: OrderRecord[] }>(
      `/admin/orders?${params.toString()}`
    );
    setLoading(false);
    if (res.ok && res.data?.orders) {
      setOrders(res.data.orders);
      if (activeOrder) {
        const refreshed = res.data.orders.find(
          (o) => o.orderNumber === activeOrder.orderNumber
        );
        if (refreshed) setActiveOrder(refreshed);
      }
    }
  }, [effectiveQuery, statusFilter, paidFilter, dateFilter, activeOrder]);

  useEffect(() => {
    void loadOrders();
  }, [effectiveQuery, statusFilter, paidFilter, dateFilter]);

  const openStatusEditor = (order: OrderRecord, presetStatus: OrderStatus) => {
    const prevRank = STATUS_ORDER_RANK[order.status] ?? 0;
    const nextRank = STATUS_ORDER_RANK[presetStatus] ?? 0;
    const isBackward = nextRank < prevRank && order.status !== presetStatus;
    const lockedOn = ['Shipped', 'Ready for pickup', 'Cancelled', 'Refunded'].includes(
      presetStatus
    );
    setStatusModalOrder(order);
    setTargetStatus(presetStatus);
    setCourier(order.shippingDetails?.courier || '');
    setTrackingNote(order.shippingDetails?.trackingNote || '');
    setReason('');
    setCustomerMessage('');
    setSendEmail(lockedOn ? true : !isBackward);
    setStatusError('');
  };

  const handleSelectTargetStatus = (next: OrderStatus) => {
    if (!statusModalOrder) return;
    const prevRank = STATUS_ORDER_RANK[statusModalOrder.status] ?? 0;
    const nextRank = STATUS_ORDER_RANK[next] ?? 0;
    const isBackward = nextRank < prevRank && statusModalOrder.status !== next;
    const lockedOn = ['Shipped', 'Ready for pickup', 'Cancelled', 'Refunded'].includes(next);
    setTargetStatus(next);
    setSendEmail(lockedOn ? true : !isBackward);
    setStatusError('');
  };

  const executeStatusSave = async () => {
    if (!statusModalOrder) return;
    const res = await apiFetch<{ order: OrderRecord }>(
      `/admin/orders/${encodeURIComponent(statusModalOrder.orderNumber)}/status`,
      {
        method: 'PUT',
        body: JSON.stringify({
          status: targetStatus,
          courier: courier.trim(),
          trackingNote: trackingNote.trim(),
          reason: reason.trim(),
          message: customerMessage.trim(),
          sendEmail,
        }),
      }
    );
    if (!res.ok) {
      setStatusError(res.error ?? 'Could not update order status.');
      return;
    }
    if (res.data?.order) {
      const updated = res.data.order;
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === updated.orderNumber ? updated : o))
      );
      if (activeOrder?.orderNumber === updated.orderNumber) {
        setActiveOrder(updated);
      }
    }
    showToast(`Order #${statusModalOrder.orderNumber} marked as ${targetStatus}`);
    setStatusModalOrder(null);
  };

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalOrder) return;
    setStatusError('');
    const prevRank = STATUS_ORDER_RANK[statusModalOrder.status] ?? 0;
    const nextRank = STATUS_ORDER_RANK[targetStatus] ?? 0;
    const isBackward = nextRank < prevRank && statusModalOrder.status !== targetStatus;

    if (isBackward && !reason.trim()) {
      setStatusError('Enter a written reason for moving this order status backwards.');
      return;
    }
    if (targetStatus === 'Shipped' && (!courier.trim() || !trackingNote.trim())) {
      setStatusError('Enter both the courier name and tracking number or rider note.');
      return;
    }
    if (targetStatus === 'Cancelled' && !reason.trim()) {
      setStatusError('Enter a cancellation reason.');
      return;
    }

    if (targetStatus === 'Cancelled' || targetStatus === 'Refunded') {
      askConfirm({
        title: `Mark #${statusModalOrder.orderNumber} as ${targetStatus}?`,
        message:
          targetStatus === 'Cancelled'
            ? `This cancels order #${statusModalOrder.orderNumber} and emails ${statusModalOrder.email}.`
            : `This marks order #${statusModalOrder.orderNumber} as Refunded and sends a refund confirmation email to ${statusModalOrder.email}.`,
        confirmLabel: `Mark as ${targetStatus}`,
        danger: true,
        onConfirm: executeStatusSave,
      });
      return;
    }

    void executeStatusSave();
  };

  const handlePreviewEmail = async () => {
    if (!statusModalOrder) return;
    const params = new URLSearchParams({
      status: targetStatus,
      message: customerMessage.trim(),
      courier: courier.trim(),
      trackingNote: trackingNote.trim(),
      reason: reason.trim(),
    });
    const res = await apiFetch<{
      preview: { subject: string; recipientEmail: string; body: string };
    }>(
      `/admin/orders/${encodeURIComponent(statusModalOrder.orderNumber)}/status-preview?${params}`
    );
    if (res.ok && res.data?.preview) {
      setEmailPreview(res.data.preview);
    }
  };

  const handleAddPrivateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !privateNoteDraft.trim()) return;
    const res = await apiFetch<{ order: OrderRecord }>(
      `/admin/orders/${encodeURIComponent(activeOrder.orderNumber)}/notes`,
      {
        method: 'POST',
        body: JSON.stringify({ text: privateNoteDraft.trim() }),
      }
    );
    if (res.ok && res.data?.order) {
      const updated = res.data.order;
      setActiveOrder(updated);
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === updated.orderNumber ? updated : o))
      );
      setPrivateNoteDraft('');
      showToast('Private note saved');
    }
  };

  const handleResendEmail = async (orderNumber: string) => {
    const res = await apiFetch<{ order: OrderRecord }>(
      `/admin/orders/${encodeURIComponent(orderNumber)}/resend-email`,
      { method: 'POST' }
    );
    if (res.ok && res.data?.order) {
      const updated = res.data.order;
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === updated.orderNumber ? updated : o))
      );
      if (activeOrder?.orderNumber === updated.orderNumber) {
        setActiveOrder(updated);
      }
      showToast(`Resent status email for #${orderNumber}`);
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedOrderIds.length === 0) return;
    if (bulkStatus === 'Shipped' && (!bulkCourier.trim() || !bulkTracking.trim())) {
      showToast('Enter courier and tracking note to bulk-mark orders Shipped');
      return;
    }
    const res = await apiFetch<{ updatedCount: number }>('/admin/orders/bulk-status', {
      method: 'POST',
      body: JSON.stringify({
        orderIds: selectedOrderIds,
        status: bulkStatus,
        courier: bulkCourier.trim(),
        trackingNote: bulkTracking.trim(),
        sendEmail: bulkSendEmail,
      }),
    });
    if (res.ok) {
      showToast(`Updated ${res.data?.updatedCount ?? 0} order(s)`);
      setSelectedOrderIds([]);
      setBulkCourier('');
      setBulkTracking('');
      await loadOrders();
    }
  };

  const isStatusLockedOn =
    statusModalOrder &&
    ['Shipped', 'Ready for pickup', 'Cancelled', 'Refunded'].includes(targetStatus);
  const isSameStatus = statusModalOrder && statusModalOrder.status === targetStatus;
  const isBackwardChange =
    statusModalOrder &&
    (STATUS_ORDER_RANK[targetStatus] ?? 0) <
      (STATUS_ORDER_RANK[statusModalOrder.status] ?? 0) &&
    !isSameStatus;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#3A1626]">
            Orders ({orders.length})
          </h2>
          <p className="text-sm text-[#7C5666]">
            Filter orders, advance status one step at a time, record courier details, and print packing slips.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-xs font-medium text-[#3A1626] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#7C5666] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search #order, name, phone, email, Paystack ref"
              className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
            >
              <option value="all">All statuses</option>
              {ALL_ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={paidFilter}
              onChange={(e) => setPaidFilter(e.target.value as 'all' | 'paid' | 'unpaid')}
              aria-label="Filter by payment"
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
            >
              <option value="all">Paid & unpaid</option>
              <option value="paid">Paid only</option>
              <option value="unpaid">Unpaid only</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'all' | 'today' | '7d' | '30d')}
              aria-label="Filter by date"
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
            >
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>
        </div>

        {selectedOrderIds.length > 0 && (
          <div className="pt-3 border-t border-[#F5C3D3] flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#9C1F4C]">
              {selectedOrderIds.length} selected:
            </span>
            <select
              value={bulkStatus}
              onChange={(e) =>
                setBulkStatus(e.target.value as 'Processing' | 'Shipped' | 'Delivered')
              }
              aria-label="Bulk status action"
              className="px-3 py-1.5 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
            >
              <option value="Processing">Mark as Processing</option>
              <option value="Shipped">Mark as Shipped</option>
              <option value="Delivered">Mark as Delivered</option>
            </select>
            {bulkStatus === 'Shipped' && (
              <>
                <input
                  type="text"
                  value={bulkCourier}
                  onChange={(e) => setBulkCourier(e.target.value)}
                  placeholder="Courier name"
                  className="px-2.5 py-1.5 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
                />
                <input
                  type="text"
                  value={bulkTracking}
                  onChange={(e) => setBulkTracking(e.target.value)}
                  placeholder="Tracking / rider note"
                  className="px-2.5 py-1.5 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
                />
              </>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs text-[#3A1626]">
              <input
                type="checkbox"
                checked={bulkSendEmail}
                onChange={(e) => setBulkSendEmail(e.target.checked)}
                className="accent-[#D13069]"
              />
              <span>Email customers</span>
            </label>
            <button
              type="button"
              onClick={handleBulkUpdate}
              className="px-3.5 py-1.5 rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer"
            >
              Apply bulk update
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-[#7C5666]">Loading orders…</p>
      ) : orders.length === 0 ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-8 text-center text-sm text-[#7C5666]">
          No orders match your current filters.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#F5C3D3] bg-[#FCE7EE]/60 text-xs text-[#7C5666]">
                  <th className="p-3 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all orders"
                      checked={orders.length > 0 && selectedOrderIds.length === orders.length}
                      onChange={(e) =>
                        setSelectedOrderIds(
                          e.target.checked ? orders.map((o) => o.orderNumber) : []
                        )
                      }
                      className="accent-[#D13069]"
                    />
                  </th>
                  <th className="p-3">Order</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Delivery</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Next step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5C3D3]">
                {orders.map((ord) => {
                  const nextStep = getSmartNextStatus(ord);
                  return (
                    <tr key={ord.orderNumber} className="hover:bg-[#FCE7EE]/30">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedOrderIds.includes(ord.orderNumber)}
                          onChange={(e) =>
                            setSelectedOrderIds((prev) =>
                              e.target.checked
                                ? [...prev, ord.orderNumber]
                                : prev.filter((id) => id !== ord.orderNumber)
                            )
                          }
                          aria-label={`Select order ${ord.orderNumber}`}
                          className="accent-[#D13069]"
                        />
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => setActiveOrder(ord)}
                          className="font-display font-bold text-[#3A1626] hover:text-[#D13069] cursor-pointer text-left"
                        >
                          #{ord.orderNumber}
                        </button>
                        <p className="text-[11px] text-[#7C5666]">
                          {new Date(ord.createdAt).toLocaleDateString('en-NG')}
                        </p>
                      </td>
                      <td className="p-3">
                        <p className="font-medium text-[#3A1626]">{ord.customerName}</p>
                        <p className="text-xs text-[#7C5666]">{ord.phone}</p>
                      </td>
                      <td className="p-3 text-xs text-[#7C5666]">{ord.deliveryZoneName}</td>
                      <td className="p-3 font-semibold text-[#D13069] tabular-nums">
                        {formatNaira(ord.totalNaira)}
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md border text-xs font-medium ${getOrderStatusBadge(
                            ord.status
                          )}`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-2">
                        {nextStep && (
                          <button
                            type="button"
                            onClick={() => openStatusEditor(ord, nextStep)}
                            className="px-3 py-1.5 rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer"
                          >
                            Mark {nextStep.toLowerCase()}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveOrder(ord)}
                          className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] hover:border-[#D13069] text-xs font-medium text-[#3A1626] cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {orders.map((ord) => {
              const nextStep = getSmartNextStatus(ord);
              return (
                <div
                  key={ord.orderNumber}
                  className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display font-bold text-lg text-[#3A1626]">
                        #{ord.orderNumber} · {ord.customerName}
                      </p>
                      <p className="text-xs text-[#7C5666]">
                        {ord.deliveryZoneName} · {ord.phone}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-xs font-medium ${getOrderStatusBadge(
                        ord.status
                      )}`}
                    >
                      {ord.status}
                    </span>
                  </div>
                  <p className="font-display text-lg font-bold text-[#D13069] tabular-nums">
                    {formatNaira(ord.totalNaira)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {nextStep && (
                      <button
                        type="button"
                        onClick={() => openStatusEditor(ord, nextStep)}
                        className="flex-1 py-2.5 min-h-[42px] rounded-lg bg-[#D13069] text-white text-sm font-medium cursor-pointer"
                      >
                        Mark {nextStep.toLowerCase()}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveOrder(ord)}
                      className="px-4 py-2.5 min-h-[42px] rounded-lg border border-[#F5C3D3] text-sm font-medium text-[#3A1626] cursor-pointer"
                    >
                      Open details
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Order Detail Drawer / Modal */}
      {activeOrder && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-end bg-[#3A1626]/40"
          role="dialog"
          aria-modal="true"
          aria-label={`Order #${activeOrder.orderNumber} details`}
        >
          <div className="w-full max-w-[620px] h-full overflow-y-auto bg-[#FFF6F9] border-l border-[#F5C3D3] p-6 space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-[#F5C3D3] pb-4">
              <div>
                <p className="text-xs text-[#7C5666]">
                  Placed {new Date(activeOrder.createdAt).toLocaleString('en-NG')}
                </p>
                <h3 className="font-display text-2xl font-bold text-[#3A1626]">
                  Order #{activeOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#7C5666]">
                  Paystack Ref: {activeOrder.reference} · {activeOrder.channel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="p-2 rounded-lg border border-[#F5C3D3] text-[#3A1626] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Smart Primary Action + Change Status + Print Packing Slip */}
            <div className="flex flex-wrap items-center gap-2">
              {getSmartNextStatus(activeOrder) && (
                <button
                  type="button"
                  onClick={() =>
                    openStatusEditor(activeOrder, getSmartNextStatus(activeOrder)!)
                  }
                  className="px-4 py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
                >
                  Mark as {getSmartNextStatus(activeOrder)!.toLowerCase()}
                </button>
              )}
              <button
                type="button"
                onClick={() => openStatusEditor(activeOrder, activeOrder.status)}
                className="px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-sm font-medium text-[#3A1626] cursor-pointer"
              >
                Change status
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] text-sm font-medium text-[#3A1626] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Packing slip</span>
              </button>
            </div>

            {/* Customer & Delivery */}
            <div className="bg-[#FCE7EE]/45 border border-[#F5C3D3] rounded-xl p-4 space-y-1 text-sm">
              <p className="font-semibold text-[#3A1626]">
                {activeOrder.customerName} · {activeOrder.phone}
              </p>
              <p className="text-xs text-[#7C5666]">{activeOrder.email}</p>
              <p className="text-xs text-[#3A1626] pt-1">
                <strong>{activeOrder.deliveryZoneName}:</strong> {activeOrder.address}
              </p>
              {activeOrder.note && (
                <p className="text-xs text-[#9C1F4C] pt-1">
                  Customer note: {activeOrder.note}
                </p>
              )}
              {activeOrder.shippingDetails && (
                <p className="text-xs text-[#3A1626] pt-1">
                  <strong>Courier:</strong> {activeOrder.shippingDetails.courier} ·{' '}
                  {activeOrder.shippingDetails.trackingNote}
                </p>
              )}
            </div>

            {/* Items & Fee Breakdown */}
            <div className="space-y-3">
              <h4 className="font-display text-lg font-bold text-[#3A1626]">
                Items & payment
              </h4>
              <ul className="divide-y divide-[#F5C3D3] text-sm">
                {activeOrder.items.map((it, idx) => (
                  <li key={idx} className="py-2 flex justify-between gap-2">
                    <span>
                      {it.quantity}× {it.name} ({it.variant})
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatNaira(it.lineTotalNaira)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-[#F5C3D3] pt-3 space-y-1 text-xs text-[#7C5666]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatNaira(activeOrder.subtotalNaira)}</span>
                </div>
                {Boolean(activeOrder.discountNaira) && (
                  <div className="flex justify-between text-[#9C1F4C]">
                    <span>Discount ({activeOrder.discountCode})</span>
                    <span className="tabular-nums">
                      -{formatNaira(activeOrder.discountNaira || 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span className="tabular-nums">
                    {activeOrder.deliveryFeeNaira === 0
                      ? 'Free'
                      : formatNaira(activeOrder.deliveryFeeNaira)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Payment processing fee</span>
                  <span className="tabular-nums">
                    {formatNaira(activeOrder.processing_fee ?? activeOrder.paystackFeeNaira)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm text-[#3A1626] pt-1">
                  <span>Total</span>
                  <span className="text-[#D13069] tabular-nums">
                    {formatNaira(activeOrder.totalNaira)}
                  </span>
                </div>
                {Boolean(activeOrder.refundedNaira) && (
                  <div className="flex justify-between text-xs font-semibold text-[#9C1F4C]">
                    <span>Refunded</span>
                    <span className="tabular-nums">
                      {formatNaira(activeOrder.refundedNaira || 0)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Private Studio Notes (never shown to customers) */}
            <div className="space-y-2 border-t border-[#F5C3D3] pt-4">
              <h4 className="font-display text-lg font-bold text-[#3A1626]">
                Private studio notes
              </h4>
              <p className="text-[11px] text-[#7C5666]">
                Only visible inside Admin — never sent to or shown to customers.
              </p>
              <form onSubmit={handleAddPrivateNote} className="flex gap-2">
                <input
                  type="text"
                  value={privateNoteDraft}
                  onChange={(e) => setPrivateNoteDraft(e.target.value)}
                  placeholder="Add internal packing or rider note"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#D13069] text-white text-xs font-medium cursor-pointer"
                >
                  Add note
                </button>
              </form>
              {activeOrder.privateNotes && activeOrder.privateNotes.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {activeOrder.privateNotes.map((n) => (
                    <li
                      key={n.id}
                      className="p-2.5 rounded-lg bg-[#FCE7EE]/55 border border-[#F5C3D3] text-xs"
                    >
                      <p className="text-[#3A1626]">{n.text}</p>
                      <p className="text-[10px] text-[#7C5666] mt-0.5">
                        {n.author} · {new Date(n.createdAt).toLocaleString('en-NG')}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Status History */}
            {activeOrder.statusHistory && activeOrder.statusHistory.length > 0 && (
              <div className="space-y-2 border-t border-[#F5C3D3] pt-4">
                <h4 className="font-display text-lg font-bold text-[#3A1626]">
                  Status history
                </h4>
                <ul className="space-y-1.5 text-xs">
                  {activeOrder.statusHistory.map((h) => (
                    <li key={h.id} className="p-2.5 rounded-lg bg-[#FCE7EE]/35 border border-[#F5C3D3]">
                      <p className="font-medium text-[#3A1626]">
                        {h.fromStatus} → {h.toStatus}{' '}
                        <span className="text-[#7C5666]">by {h.changedBy}</span>
                      </p>
                      {h.reason && <p className="text-[#9C1F4C]">Reason: {h.reason}</p>}
                      <p className="text-[10px] text-[#7C5666]">
                        {new Date(h.createdAt).toLocaleString('en-NG')} ·{' '}
                        {h.emailSent ? 'Email sent' : 'No email sent'}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Email Log & Resend */}
            <div className="space-y-2 border-t border-[#F5C3D3] pt-4">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-lg font-bold text-[#3A1626]">
                  Customer emails
                </h4>
                <button
                  type="button"
                  onClick={() => handleResendEmail(activeOrder.orderNumber)}
                  className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] cursor-pointer"
                >
                  Resend email
                </button>
              </div>
              {(!activeOrder.emailLog || activeOrder.emailLog.length === 0) ? (
                <p className="text-xs text-[#7C5666]">No emails sent yet.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {activeOrder.emailLog.map((e, i) => (
                    <li
                      key={i}
                      className="p-2.5 rounded-lg bg-[#FCE7EE]/35 border border-[#F5C3D3] flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-medium text-[#3A1626]">{e.subject}</p>
                        <p className="text-[11px] text-[#7C5666]">
                          {new Date(e.sentAt).toLocaleString('en-NG')}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#FFF6F9] border border-[#F5C3D3] text-[11px] font-medium text-[#9C1F4C]">
                        {e.deliveryStatus || 'Sent'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Order Status Update Modal */}
      {statusModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3A1626]/45"
          role="dialog"
          aria-modal="true"
          aria-label={`Update status for #${statusModalOrder.orderNumber}`}
        >
          <form
            onSubmit={handleStatusSubmit}
            className="w-full max-w-[520px] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F5C3D3] pb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-[#3A1626]">
                  Update Order #{statusModalOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#7C5666]">
                  Current status: <strong>{statusModalOrder.status}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStatusModalOrder(null)}
                className="p-1.5 rounded-lg border border-[#F5C3D3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {statusError && (
              <p role="alert" className="text-xs text-[#9C1F4C] font-medium">
                {statusError}
              </p>
            )}

            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                New status
              </label>
              <select
                value={targetStatus}
                onChange={(e) => handleSelectTargetStatus(e.target.value as OrderStatus)}
                className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              >
                {ALL_ORDER_STATUSES.map((st) => {
                  const prevRank = STATUS_ORDER_RANK[statusModalOrder.status] ?? 0;
                  const stRank = STATUS_ORDER_RANK[st] ?? 0;
                  const backwardDisabled =
                    role === 'staff' && stRank < prevRank && st !== statusModalOrder.status;
                  const refundDisabled = role === 'staff' && st === 'Refunded';
                  return (
                    <option
                      key={st}
                      value={st}
                      disabled={backwardDisabled || refundDisabled}
                    >
                      {st}
                      {backwardDisabled || refundDisabled ? ' (Owner only)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {targetStatus === 'Shipped' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#3A1626] mb-1">
                    Courier name *
                  </label>
                  <input
                    type="text"
                    value={courier}
                    onChange={(e) => setCourier(e.target.value)}
                    placeholder="e.g. GIG Logistics / Dispatch Rider"
                    className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3A1626] mb-1">
                    Tracking number or rider note *
                  </label>
                  <input
                    type="text"
                    value={trackingNote}
                    onChange={(e) => setTrackingNote(e.target.value)}
                    placeholder="Waybill # or rider phone"
                    className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                  />
                </div>
              </div>
            )}

            {(targetStatus === 'Cancelled' || isBackwardChange) && (
              <div>
                <label className="block text-xs font-medium text-[#3A1626] mb-1">
                  {targetStatus === 'Cancelled'
                    ? 'Cancellation reason *'
                    : 'Reason for moving status backwards *'}
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Write a clear explanation"
                  className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
                />
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="font-medium text-[#3A1626]">
                  Message to customer (optional)
                </label>
                <span className="text-[#7C5666]">{customerMessage.length}/300</span>
              </div>
              <textarea
                rows={2}
                maxLength={300}
                value={customerMessage}
                onChange={(e) => setCustomerMessage(e.target.value)}
                placeholder="Shown inside the customer status email"
                className="w-full px-3 py-2 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              />
            </div>

            <div className="bg-[#FCE7EE]/55 border border-[#F5C3D3] rounded-lg p-3 space-y-2 text-xs">
              {isSameStatus ? (
                <p className="text-[#7C5666]">
                  Status unchanged — saving will not send a duplicate email.
                </p>
              ) : (
                <label className="flex items-center gap-2 text-[#3A1626] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(isStatusLockedOn || sendEmail)}
                    disabled={Boolean(isStatusLockedOn)}
                    onChange={(e) => setSendEmail(e.target.checked)}
                    className="accent-[#D13069]"
                  />
                  <span>
                    An email will be sent to <strong>{statusModalOrder.email}</strong>
                    {isStatusLockedOn ? ' (always sent for this status)' : ''}
                  </span>
                </label>
              )}
              <button
                type="button"
                onClick={handlePreviewEmail}
                className="inline-flex items-center gap-1 text-[#D13069] font-medium hover:underline cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Preview email</span>
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStatusModalOrder(null)}
                className="px-4 py-2 min-h-[40px] rounded-lg border border-[#F5C3D3] text-sm font-medium text-[#3A1626] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
              >
                Save status
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Email Preview Modal */}
      {emailPreview && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#3A1626]/45"
          role="dialog"
          aria-modal="true"
          aria-label="Customer email preview"
        >
          <div className="w-full max-w-[540px] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#F5C3D3] pb-3">
              <div>
                <p className="text-xs text-[#7C5666]">To: {emailPreview.recipientEmail}</p>
                <h4 className="font-display text-lg font-bold text-[#3A1626]">
                  {emailPreview.subject}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setEmailPreview(null)}
                className="px-3 py-1 rounded-lg border border-[#F5C3D3] text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-[#3A1626] bg-[#FCE7EE]/45 border border-[#F5C3D3] rounded-xl p-4 max-h-[60vh] overflow-y-auto">
              {emailPreview.body}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Transactions & Refunds Module                                           */
/* -------------------------------------------------------------------------- */

export const AdminTransactionsModule: React.FC<{
  role: AdminRole;
  showToast: (msg: string) => void;
  askConfirm: (state: ConfirmState) => void;
}> = ({ role, showToast, askConfirm }) => {
  const [txs, setTxs] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refundTarget, setRefundTarget] = useState<TransactionRecord | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ transactions: TransactionRecord[] }>('/admin/transactions');
    if (res.ok && res.data?.transactions) {
      setTxs(res.data.transactions);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openRefundModal = (tx: TransactionRecord) => {
    setRefundTarget(tx);
    setRefundAmount(String(tx.amountNaira));
    setRefundReason('Customer refund');
  };

  const handleRefundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const amt = Math.round(Number(refundAmount));
    if (amt <= 0 || amt > refundTarget.amountNaira) {
      showToast('Enter a valid refund amount');
      return;
    }
    const target = refundTarget;
    const reasonText = refundReason.trim() || 'Store refund';
    setRefundTarget(null);
    askConfirm({
      title: 'Confirm Paystack refund',
      message: `Refund ${formatNaira(amt)} to the customer's card? This cannot be undone.`,
      confirmLabel: `Refund ${formatNaira(amt)}`,
      danger: true,
      onConfirm: async () => {
        const res = await apiFetch(
          `/admin/transactions/${encodeURIComponent(target.id)}/refund`,
          {
            method: 'POST',
            body: JSON.stringify({ amountNaira: amt, reason: reasonText }),
          }
        );
        if (!res.ok) {
          showToast(res.error ?? 'Could not process refund');
          return;
        }
        await load();
        showToast(`Refunded ${formatNaira(amt)}`);
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Transactions ({txs.length})
        </h2>
        <p className="text-sm text-[#7C5666]">
          Paystack payments and refunds. {role !== 'owner' ? 'Refunds require owner access.' : ''}
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-[#7C5666]">Loading transactions…</p>
      ) : txs.length === 0 ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-8 text-center text-sm text-[#7C5666]">
          No transactions recorded yet.
        </div>
      ) : (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#F5C3D3] bg-[#FCE7EE]/60 text-xs text-[#7C5666]">
                <th className="p-3">Reference</th>
                <th className="p-3">Order</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Method</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Status</th>
                {role === 'owner' && <th className="p-3 text-right">Refund</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5C3D3]">
              {txs.map((tx) => (
                <tr key={tx.id} className="hover:bg-[#FCE7EE]/30">
                  <td className="p-3 text-xs font-medium text-[#3A1626]">{tx.reference}</td>
                  <td className="p-3 text-xs text-[#7C5666]">#{tx.orderNumber}</td>
                  <td className="p-3 text-xs text-[#7C5666]">{tx.email}</td>
                  <td className="p-3 text-xs text-[#3A1626]">{tx.method}</td>
                  <td className="p-3 font-semibold text-[#D13069] tabular-nums">
                    {formatNaira(tx.amountNaira)}
                  </td>
                  <td className="p-3 text-xs font-medium text-[#9C1F4C]">{tx.status}</td>
                  {role === 'owner' && (
                    <td className="p-3 text-right">
                      {tx.status === 'Successful' && (
                        <button
                          type="button"
                          onClick={() => openRefundModal(tx)}
                          className="px-3 py-1.5 rounded-lg border border-[#9C1F4C] text-xs font-medium text-[#9C1F4C] hover:bg-[#FCE7EE] cursor-pointer"
                        >
                          Issue refund
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3A1626]/45"
          role="dialog"
          aria-modal="true"
          aria-label="Issue refund"
        >
          <form
            onSubmit={handleRefundSubmit}
            className="w-full max-w-[440px] bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display text-xl font-bold text-[#3A1626]">
              Issue Paystack refund
            </h3>
            <p className="text-xs text-[#7C5666]">
              Order #{refundTarget.orderNumber} · Max refundable{' '}
              <strong>{formatNaira(refundTarget.amountNaira)}</strong>. Partial refunds preserve
              the order status; full refunds mark the order Refunded.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                Refund amount (₦)
              </label>
              <input
                type="number"
                min={1}
                max={refundTarget.amountNaira}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">
                Reason
              </label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#F5C3D3] text-sm text-[#3A1626] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
              >
                Continue
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Complaints Module                                                       */
/* -------------------------------------------------------------------------- */

export const AdminComplaintsModule: React.FC<{
  showToast: (msg: string) => void;
}> = ({ showToast }) => {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { text: string; status: ComplaintStatus; orderNumber: string }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiFetch<{ complaints: ComplaintRecord[] }>('/admin/complaints');
    if (res.ok && res.data?.complaints) {
      setComplaints(res.data.complaints);
      const next: Record<string, { text: string; status: ComplaintStatus; orderNumber: string }> =
        {};
      res.data.complaints.forEach((c) => {
        next[c.reference] = {
          text: '',
          status: c.status,
          orderNumber: c.orderNumber,
        };
      });
      setReplyDrafts(next);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReply = async (ref: string) => {
    const draft = replyDrafts[ref];
    if (!draft) return;
    const res = await apiFetch<{ complaint: ComplaintRecord }>(
      `/admin/complaints/${encodeURIComponent(ref)}/reply`,
      {
        method: 'POST',
        body: JSON.stringify(draft),
      }
    );
    if (res.ok) {
      showToast(`Updated ${ref}`);
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Customer complaints ({complaints.length})
        </h2>
        <p className="text-sm text-[#7C5666]">
          Sorted oldest unanswered first. Reply directly, update status, or link the order number.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-[#7C5666]">Loading complaints…</p>
      ) : complaints.length === 0 ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-8 text-center text-sm text-[#7C5666]">
          No complaints submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.map((c) => {
            const draft = replyDrafts[c.reference] || {
              text: '',
              status: c.status,
              orderNumber: c.orderNumber,
            };
            return (
              <div
                key={c.reference}
                className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F5C3D3] pb-3">
                  <div>
                    <p className="font-display text-lg font-bold text-[#3A1626]">
                      {c.reference} · {c.problemType}
                    </p>
                    <p className="text-xs text-[#7C5666]">
                      {c.email} · {c.phone} · Opened {formatAgeLabel(c.createdAt)}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded border border-[#D13069]/50 bg-[#FCE7EE] text-xs font-medium text-[#9C1F4C]">
                    {c.status}
                  </span>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {c.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg text-xs ${
                        m.sender === 'shop'
                          ? 'bg-[#FCE7EE] border border-[#D13069]/30 ml-6'
                          : 'bg-[#FCE7EE]/40 border border-[#F5C3D3] mr-6'
                      }`}
                    >
                      <p className="font-semibold text-[#3A1626]">{m.senderName}</p>
                      <p className="text-[#3A1626] mt-0.5">{m.text}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-[#F5C3D3]">
                  <div className="md:col-span-5">
                    <input
                      type="text"
                      value={draft.text}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [c.reference]: { ...draft, text: e.target.value },
                        }))
                      }
                      placeholder="Write a reply to the customer"
                      className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <input
                      type="text"
                      value={draft.orderNumber}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [c.reference]: { ...draft, orderNumber: e.target.value },
                        }))
                      }
                      placeholder="Order #"
                      className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [c.reference]: {
                            ...draft,
                            status: e.target.value as ComplaintStatus,
                          },
                        }))
                      }
                      className="w-full px-2.5 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs text-[#3A1626]"
                    >
                      <option value="Received">Received</option>
                      <option value="In review">In review</option>
                      <option value="Awaiting your reply">Awaiting reply</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="button"
                      onClick={() => handleReply(c.reference)}
                      className="w-full py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-xs font-medium cursor-pointer"
                    >
                      Send update
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Customers Directory                                                     */
/* -------------------------------------------------------------------------- */

interface AdminCustomerItem extends CustomerAccount {
  orders: OrderRecord[];
  complaints: ComplaintRecord[];
}

export const AdminCustomersModule: React.FC = () => {
  const [customers, setCustomers] = useState<AdminCustomerItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    const res = await apiFetch<{ customers: AdminCustomerItem[] }>(
      `/admin/customers?${params.toString()}`
    );
    if (res.ok && res.data?.customers) {
      setCustomers(res.data.customers);
    }
    setLoading(false);
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Customers ({customers.length})
        </h2>
        <p className="text-sm text-[#7C5666]">
          Search customer profiles to view their order history and open complaints.
        </p>
      </div>

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7C5666] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, email, or phone"
            className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#7C5666]">Loading customers…</p>
      ) : customers.length === 0 ? (
        <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-8 text-center text-sm text-[#7C5666]">
          No customer accounts found.
        </div>
      ) : (
        <div className="space-y-3">
          {customers.map((cust) => {
            const totalSpent = cust.orders.reduce((s, o) => s + o.totalNaira, 0);
            return (
              <div
                key={cust.id}
                className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-lg text-[#3A1626]">
                      {cust.fullName}
                    </p>
                    <p className="text-xs text-[#7C5666]">
                      {cust.email} · {cust.phone}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-semibold text-[#D13069] tabular-nums">
                      {formatNaira(totalSpent)} spent
                    </p>
                    <p className="text-[#7C5666]">
                      {cust.orders.length} order(s) · {cust.complaints.length} complaint(s)
                    </p>
                  </div>
                </div>
                {cust.orders.length > 0 && (
                  <p className="text-xs text-[#7C5666]">
                    Recent orders:{' '}
                    {cust.orders
                      .slice(0, 4)
                      .map((o) => `#${o.orderNumber} (${o.status})`)
                      .join(', ')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Discount Codes Module (Owner Only Create/Pause)                         */
/* -------------------------------------------------------------------------- */

export const AdminDiscountsModule: React.FC<{
  showToast: (msg: string) => void;
}> = ({ showToast }) => {
  const [codes, setCodes] = useState<DiscountCodeRecord[]>([]);
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percent' | 'fixed' | 'free_delivery'>('percent');
  const [value, setValue] = useState('10');
  const [freeDelivery, setFreeDelivery] = useState(false);
  const [minSubtotalNaira, setMinSubtotalNaira] = useState('10000');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [oneUsePerCustomer, setOneUsePerCustomer] = useState(false);
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<{ discountCodes: DiscountCodeRecord[] }>('/admin/discounts');
    if (res.ok && res.data?.discountCodes) {
      setCodes(res.data.discountCodes);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await apiFetch<{ discountCode: DiscountCodeRecord }>('/admin/discounts', {
      method: 'POST',
      body: JSON.stringify({
        code,
        type,
        value: type === 'free_delivery' ? 0 : Number(value),
        freeDelivery: type === 'free_delivery' || freeDelivery,
        minSubtotalNaira: Number(minSubtotalNaira || 0),
        startsAt: startsAt || undefined,
        endsAt: endsAt || undefined,
        maxUses: maxUses ? Number(maxUses) : undefined,
        oneUsePerCustomer,
        label,
      }),
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not create code.');
      return;
    }
    setCode('');
    setLabel('');
    setFreeDelivery(false);
    setStartsAt('');
    setEndsAt('');
    setMaxUses('');
    setOneUsePerCustomer(false);
    showToast('Discount code created');
    await load();
  };

  const toggleActive = async (item: DiscountCodeRecord) => {
    const res = await apiFetch(`/admin/discounts/${encodeURIComponent(item.code)}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !item.active }),
    });
    if (res.ok) {
      showToast(item.active ? `Paused ${item.code}` : `Resumed ${item.code}`);
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Discount codes
        </h2>
        <p className="text-sm text-[#7C5666]">
          Create percentage, fixed Naira, or free-delivery promo codes with optional dates and usage limits.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-4"
      >
        <h3 className="font-display text-lg font-bold text-[#3A1626]">
          Create promo code
        </h3>
        {error && <p className="text-xs text-[#9C1F4C] font-medium">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. PINK15)"
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value as 'percent' | 'fixed' | 'free_delivery')
            }
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          >
            <option value="percent">% Percentage</option>
            <option value="fixed">₦ Fixed amount</option>
            <option value="free_delivery">Free delivery</option>
          </select>
          <input
            type="number"
            min={0}
            disabled={type === 'free_delivery'}
            value={type === 'free_delivery' ? '0' : value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Value"
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm disabled:opacity-50"
          />
          <input
            type="number"
            min={0}
            value={minSubtotalNaira}
            onChange={(e) => setMinSubtotalNaira(e.target.value)}
            placeholder="Min spend ₦"
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
          <button
            type="submit"
            className="py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            Create code
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-[#7C5666] mb-1">
              Starts date (optional)
            </label>
            <input
              type="date"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="w-full px-3 py-2 min-h-[38px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#7C5666] mb-1">
              Expiry date (optional)
            </label>
            <input
              type="date"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="w-full px-3 py-2 min-h-[38px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#7C5666] mb-1">
              Max total uses (optional)
            </label>
            <input
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Unlimited"
              className="w-full px-3 py-2 min-h-[38px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs"
            />
          </div>
          <div className="flex flex-col justify-end gap-1.5">
            {type !== 'free_delivery' && (
              <label className="inline-flex items-center gap-2 text-xs text-[#3A1626] cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeDelivery}
                  onChange={(e) => setFreeDelivery(e.target.checked)}
                  className="accent-[#D13069]"
                />
                <span>Also include free delivery</span>
              </label>
            )}
            <label className="inline-flex items-center gap-2 text-xs text-[#3A1626] cursor-pointer">
              <input
                type="checkbox"
                checked={oneUsePerCustomer}
                onChange={(e) => setOneUsePerCustomer(e.target.checked)}
                className="accent-[#D13069]"
              />
              <span>One use per customer</span>
            </label>
          </div>
        </div>

        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Customer-facing label (e.g. 15% off orders ₦10,000+)"
          className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
        />
      </form>

      <div className="space-y-3">
        {codes.map((d) => (
          <div
            key={d.code}
            className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="font-display text-lg font-bold text-[#3A1626]">
                {d.code}{' '}
                <span className="text-xs font-body font-normal text-[#7C5666]">
                  · {d.label}
                </span>
              </p>
              <p className="text-xs text-[#7C5666]">
                Min subtotal: {formatNaira(d.minSubtotalNaira)} · Used {d.usesCount}
                {d.maxUses ? `/${d.maxUses}` : ''} time(s)
                {d.freeDelivery ? ' · Free delivery' : ''}
                {d.oneUsePerCustomer ? ' · 1/customer' : ''}
                {d.endsAt ? ` · Ends ${d.endsAt.slice(0, 10)}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleActive(d)}
              className={`px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                d.active
                  ? 'border-[#D13069] bg-[#FCE7EE] text-[#9C1F4C]'
                  : 'border-[#F5C3D3] bg-[#FFF6F9] text-[#7C5666]'
              }`}
            >
              {d.active ? 'Active (Pause)' : 'Paused (Resume)'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Reviews & Newsletter Modules                                            */
/* -------------------------------------------------------------------------- */

export const AdminReviewsModule: React.FC<{
  showToast: (msg: string) => void;
}> = ({ showToast }) => {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await apiFetch<{ reviews: ReviewRecord[] }>('/admin/reviews');
    if (res.ok && res.data?.reviews) {
      setReviews(res.data.reviews);
      const map: Record<string, string> = {};
      res.data.reviews.forEach((r) => {
        map[r.id] = r.reply || '';
      });
      setReplyDrafts(map);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateReview = async (
    id: string,
    payload: { status?: ReviewRecord['status']; reply?: string }
  ) => {
    const res = await apiFetch(`/admin/reviews/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast('Review updated');
      await load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Product reviews ({reviews.length})
        </h2>
        <p className="text-sm text-[#7C5666]">
          Approve, hide, or reply to customer reviews before they appear on product pages.
        </p>
      </div>
      <div className="space-y-3">
        {reviews.map((r) => (
          <div
            key={r.id}
            className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-display font-bold text-[#3A1626]">
                  {r.productName} · {'★'.repeat(r.rating)}
                </p>
                <p className="text-xs text-[#7C5666]">
                  By {r.authorName} · {new Date(r.createdAt).toLocaleDateString('en-NG')}
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#9C1F4C]">
                {r.status}
              </span>
            </div>
            <p className="text-sm text-[#3A1626]">{r.text}</p>
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type="text"
                value={replyDrafts[r.id] ?? ''}
                onChange={(e) =>
                  setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                }
                placeholder="Write a shop reply"
                className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-xs"
              />
              <button
                type="button"
                onClick={() => updateReview(r.id, { reply: replyDrafts[r.id] || '' })}
                className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FFF6F9] text-xs font-medium cursor-pointer"
              >
                Save reply
              </button>
              <button
                type="button"
                onClick={() => updateReview(r.id, { status: 'Approved' })}
                className="px-3 py-1.5 rounded-lg bg-[#D13069] text-white text-xs font-medium cursor-pointer"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => updateReview(r.id, { status: 'Hidden' })}
                className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] text-xs text-[#9C1F4C] cursor-pointer"
              >
                Hide
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminNewsletterModule: React.FC = () => {
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);

  useEffect(() => {
    void apiFetch<{ subscribers: NewsletterSubscriber[] }>('/admin/newsletter').then(
      (res) => {
        if (res.ok && res.data?.subscribers) setSubscribers(res.data.subscribers);
      }
    );
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#3A1626]">
            Newsletter ({subscribers.length})
          </h2>
          <p className="text-sm text-[#7C5666]">
            Subscribed emails ready for launch updates and restock alerts.
          </p>
        </div>
        <a
          href={`${CONFIG.API_BASE_URL}/admin/newsletter/export.csv`}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </a>
      </div>

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl divide-y divide-[#F5C3D3]">
        {subscribers.length === 0 ? (
          <p className="p-6 text-sm text-[#7C5666] text-center">
            No newsletter subscribers yet.
          </p>
        ) : (
          subscribers.map((s) => (
            <div
              key={s.id}
              className="p-3.5 flex items-center justify-between gap-3 text-sm"
            >
              <span className="font-medium text-[#3A1626]">{s.email}</span>
              <span className="text-xs text-[#7C5666]">
                {new Date(s.createdAt).toLocaleDateString('en-NG')}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. Store Settings, Staff & Activity Log (Owner Only for Settings & Staff)  */
/* -------------------------------------------------------------------------- */

export const AdminSettingsModule: React.FC<{
  showToast: (msg: string) => void;
}> = ({ showToast }) => {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void apiFetch<{ settings: StoreSettings }>('/admin/settings').then((res) => {
      if (res.ok && res.data?.settings) setSettings(res.data.settings);
    });
  }, []);

  if (!settings) {
    return <p className="text-sm text-[#7C5666]">Loading store settings…</p>;
  }

  const updateZone = (idx: number, patch: Partial<DeliveryZone>) => {
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            deliveryZones: prev.deliveryZones.map((z, i) =>
              i === idx ? { ...z, ...patch } : z
            ),
          }
        : prev
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await apiFetch<{ settings: StoreSettings }>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    setSaving(false);
    if (res.ok) {
      showToast('Store settings saved');
    } else {
      showToast(res.error ?? 'Could not save settings');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Store settings
        </h2>
        <p className="text-sm text-[#7C5666]">
          Update delivery fees, contact details, announcement bar, holiday mode, and owner 2-step sign-in.
        </p>
      </div>

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#3A1626] mb-1">
            Announcement banner (optional top bar message)
          </label>
          <input
            type="text"
            value={settings.announcementBanner}
            onChange={(e) =>
              setSettings({ ...settings, announcementBanner: e.target.value })
            }
            placeholder="e.g. Same-day Abeokuta pickup open Mon–Sat"
            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
        </div>

        <div className="p-3.5 rounded-lg bg-[#FCE7EE]/55 border border-[#F5C3D3] space-y-2">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-[#3A1626] cursor-pointer">
            <input
              type="checkbox"
              checked={settings.holidayMode}
              onChange={(e) =>
                setSettings({ ...settings, holidayMode: e.target.checked })
              }
              className="accent-[#D13069]"
            />
            <span>Holiday mode (show studio break notice across the store)</span>
          </label>
          {settings.holidayMode && (
            <input
              type="text"
              value={settings.holidayMessage}
              onChange={(e) =>
                setSettings({ ...settings, holidayMessage: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#FFF6F9] border border-[#F5C3D3] text-xs"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Contact email
            </label>
            <input
              type="email"
              value={settings.contactEmail}
              onChange={(e) =>
                setSettings({ ...settings, contactEmail: e.target.value })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              WhatsApp number
            </label>
            <input
              type="text"
              value={settings.whatsappNumber}
              onChange={(e) =>
                setSettings({ ...settings, whatsappNumber: e.target.value })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Instagram handle
            </label>
            <input
              type="text"
              value={settings.instagramHandle}
              onChange={(e) =>
                setSettings({ ...settings, instagramHandle: e.target.value })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-[#3A1626] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.ownerTwoStepEnabled}
            onChange={(e) =>
              setSettings({ ...settings, ownerTwoStepEnabled: e.target.checked })
            }
            className="accent-[#D13069]"
          />
          <span>Require two-step verification code when the Owner signs in</span>
        </label>
      </div>

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-3">
        <h3 className="font-display text-lg font-bold text-[#3A1626]">
          Delivery zones & fees
        </h3>
        <div className="space-y-3">
          {settings.deliveryZones.map((zone, idx) => (
            <div
              key={zone.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-3 rounded-lg bg-[#FCE7EE]/35 border border-[#F5C3D3]"
            >
              <input
                type="text"
                value={zone.name}
                onChange={(e) => updateZone(idx, { name: e.target.value })}
                className="sm:col-span-4 px-2.5 py-1.5 rounded bg-[#FFF6F9] border border-[#F5C3D3] text-xs font-medium"
              />
              <input
                type="text"
                value={zone.eta}
                onChange={(e) => updateZone(idx, { eta: e.target.value })}
                className="sm:col-span-5 px-2.5 py-1.5 rounded bg-[#FFF6F9] border border-[#F5C3D3] text-xs"
              />
              <input
                type="number"
                min={0}
                value={zone.feeNaira}
                onChange={(e) => updateZone(idx, { feeNaira: Number(e.target.value) })}
                aria-label={`Fee for ${zone.name}`}
                className="sm:col-span-3 px-2.5 py-1.5 rounded bg-[#FFF6F9] border border-[#F5C3D3] text-xs font-semibold text-[#D13069]"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-[#3A1626]">
          Order, return & refund rules
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Return window (days)
            </label>
            <input
              type="number"
              min={1}
              value={settings.returnWindowDays ?? 3}
              onChange={(e) =>
                setSettings({ ...settings, returnWindowDays: Number(e.target.value) })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Report faulty/wrong items (hours)
            </label>
            <input
              type="number"
              min={1}
              value={settings.faultReportHours ?? 48}
              onChange={(e) =>
                setSettings({ ...settings, faultReportHours: Number(e.target.value) })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Refund payout window (business days)
            </label>
            <input
              type="number"
              min={1}
              value={settings.refundApprovalDays ?? 2}
              onChange={(e) =>
                setSettings({ ...settings, refundApprovalDays: Number(e.target.value) })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#3A1626] mb-1">
            Non-returnable items note
          </label>
          <input
            type="text"
            value={settings.nonReturnableItems ?? ''}
            onChange={(e) =>
              setSettings({ ...settings, nonReturnableItems: e.target.value })
            }
            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#3A1626] mb-1">
            Refund fee policy summary
          </label>
          <input
            type="text"
            value={settings.refundProcessingFee ?? ''}
            onChange={(e) =>
              setSettings({ ...settings, refundProcessingFee: e.target.value })
            }
            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#3A1626] mb-1">
            Complaint reply time estimate
          </label>
          <input
            type="text"
            value={settings.complaintReplyEstimate ?? ''}
            onChange={(e) =>
              setSettings({ ...settings, complaintReplyEstimate: e.target.value })
            }
            className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
        </div>
      </div>

      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-4">
        <h3 className="font-display text-lg font-bold text-[#3A1626]">
          Paystack fee, stock threshold & analytics
        </h3>
        <label className="inline-flex items-center gap-2 text-sm text-[#3A1626] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.customerPaysFee !== false}
            onChange={(e) =>
              setSettings({ ...settings, customerPaysFee: e.target.checked })
            }
            className="accent-[#D13069]"
          />
          <span>Customer pays Paystack processing fee at checkout</span>
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Fee rate (e.g. 0.015)
            </label>
            <input
              type="number"
              step="0.001"
              min={0}
              max={0.2}
              value={settings.paystackFeePercent ?? 0.015}
              onChange={(e) =>
                setSettings({ ...settings, paystackFeePercent: Number(e.target.value) })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Flat fee (₦)
            </label>
            <input
              type="number"
              min={0}
              value={settings.paystackFeeFlat ?? 100}
              onChange={(e) =>
                setSettings({ ...settings, paystackFeeFlat: Number(e.target.value) })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Flat waived below (₦)
            </label>
            <input
              type="number"
              min={0}
              value={settings.paystackFeeFlatWaivedBelow ?? 2500}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  paystackFeeFlatWaivedBelow: Number(e.target.value),
                })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Fee cap (₦)
            </label>
            <input
              type="number"
              min={0}
              value={settings.paystackFeeCap ?? 2000}
              onChange={(e) =>
                setSettings({ ...settings, paystackFeeCap: Number(e.target.value) })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Low-stock threshold
            </label>
            <input
              type="number"
              min={0}
              value={settings.lowStockThreshold ?? 3}
              onChange={(e) =>
                setSettings({ ...settings, lowStockThreshold: Number(e.target.value) })
              }
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Google Analytics 4 ID (optional, loads only after consent)
            </label>
            <input
              type="text"
              value={settings.gaMeasurementId ?? ''}
              onChange={(e) =>
                setSettings({ ...settings, gaMeasurementId: e.target.value })
              }
              placeholder="G-XXXXXXXXXX"
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3A1626] mb-1">
              Meta Pixel ID (optional, loads only after consent)
            </label>
            <input
              type="text"
              value={settings.metaPixelId ?? ''}
              onChange={(e) =>
                setSettings({ ...settings, metaPixelId: e.target.value })
              }
              placeholder="123456789012345"
              className="w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 min-h-[44px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
      >
        {saving ? 'Saving…' : 'Save store settings'}
      </button>
    </form>
  );
};

export const AdminStaffModule: React.FC<{
  showToast: (msg: string) => void;
}> = ({ showToast }) => {
  const [staff, setStaff] = useState<AdminUserAccount[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'staff' | 'owner'>('staff');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<{ staff: AdminUserAccount[] }>('/admin/staff');
    if (res.ok && res.data?.staff) setStaff(res.data.staff);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await apiFetch('/admin/staff', {
      method: 'POST',
      body: JSON.stringify({ name, email, role, password }),
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not add staff member.');
      return;
    }
    setName('');
    setEmail('');
    setPassword('');
    showToast('Staff account added');
    await load();
  };

  const toggleActive = async (member: AdminUserAccount) => {
    const res = await apiFetch(`/admin/staff/${encodeURIComponent(member.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !member.active }),
    });
    if (!res.ok) {
      showToast(res.error ?? 'Could not update staff account');
      return;
    }
    showToast(member.active ? `Disabled ${member.name}` : `Enabled ${member.name}`);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Staff accounts ({staff.length})
        </h2>
        <p className="text-sm text-[#7C5666]">
          Staff can manage products, stock, orders, and complaints, but cannot issue refunds, change store settings, or manage staff.
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-3"
      >
        <h3 className="font-display text-lg font-bold text-[#3A1626]">
          Add team member
        </h3>
        {error && <p className="text-xs text-[#9C1F4C] font-medium">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'staff' | 'owner')}
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          >
            <option value="staff">Staff</option>
            <option value="owner">Owner</option>
          </select>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (8+ chars)"
            className="px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm"
          />
          <button
            type="submit"
            className="py-2 min-h-[40px] rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium cursor-pointer"
          >
            Create account
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {staff.map((m) => (
          <div
            key={m.id}
            className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="font-display font-bold text-[#3A1626]">
                {m.name}{' '}
                <span className="text-xs font-body font-medium text-[#D13069] uppercase">
                  · {m.role}
                </span>
              </p>
              <p className="text-xs text-[#7C5666]">{m.email}</p>
            </div>
            <button
              type="button"
              onClick={() => toggleActive(m)}
              className="px-3.5 py-1.5 rounded-lg border border-[#F5C3D3] text-xs font-medium text-[#3A1626] cursor-pointer"
            >
              {m.active ? 'Disable access' : 'Re-enable access'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminActivityModule: React.FC = () => {
  const [entries, setEntries] = useState<ActivityLogEntry[]>([]);

  useEffect(() => {
    void apiFetch<{ activityLog: ActivityLogEntry[] }>('/admin/activity').then((res) => {
      if (res.ok && res.data?.activityLog) setEntries(res.data.activityLog);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#3A1626]">
          Activity log ({entries.length})
        </h2>
        <p className="text-sm text-[#7C5666]">
          Automatic audit trail of every status change, refund, and price or setting update.
        </p>
      </div>
      <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl divide-y divide-[#F5C3D3]">
        {entries.length === 0 ? (
          <p className="p-6 text-sm text-[#7C5666] text-center">No activity logged yet.</p>
        ) : (
          entries.map((e) => (
            <div
              key={e.id}
              className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-semibold text-[#3A1626]">
                  {e.action} · <span className="text-[#D13069]">{e.target}</span>
                </p>
                <p className="text-[#7C5666]">
                  {e.actorName} ({e.actorRole}) — {e.details}
                </p>
              </div>
              <span className="text-[#7C5666]">
                {new Date(e.createdAt).toLocaleString('en-NG')}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
