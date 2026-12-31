import React, { useState } from 'react';
import { Check, Heart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  Product,
  formatNaira,
  getProductAvailableStock,
  isProductSoldOut,
} from '../data/store';
import { ProductImage } from './BrandMark';

interface ProductCardProps {
  product: Product;
  onOpenProduct: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onOpenProduct,
  onQuickAdd,
}) => {
  const { isInWishlist, toggleWishlist, storeSettings } = useAuth();
  const [justAdded, setJustAdded] = useState(false);
  const lowStockLimit = Number(storeSettings?.lowStockThreshold ?? 3);
  const saved = isInWishlist(product.id);
  const soldOut = isProductSoldOut(product);
  const availableStock = getProductAvailableStock(product);

  const badgeText = soldOut
    ? 'Sold out'
    : product.statusNote === 'New Arrival'
      ? 'New'
      : product.statusNote === 'Best Seller' || product.featured
        ? 'Bestseller'
        : null;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (soldOut || justAdded) return;
    onQuickAdd(product);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group flex flex-col bg-[#FFF6F9] border border-[#F5C3D3] rounded-2xl overflow-hidden transition-colors duration-200 hover:border-[#D13069] active:scale-[0.99]">
      {/* Arch-top 4:5 Image Frame */}
      <div className="p-2.5 sm:p-3 pb-0">
        <div className="relative aspect-[4/5] w-full overflow-hidden arch-frame bg-[#F5C3D3]">
          <button
            type="button"
            onClick={() => onOpenProduct(product.id)}
            className="w-full h-full text-left cursor-pointer focus-visible:outline-offset-[-2px]"
            aria-label={`View details for ${product.name}`}
          >
            <ProductImage
              src={product.image}
              alt={product.name}
              titleFallback={product.name}
              loading="lazy"
              className={`transition-transform duration-300 group-hover:scale-[1.03] ${
                soldOut ? 'opacity-60 grayscale-[20%]' : ''
              }`}
            />
          </button>

          {badgeText && (
            <span
              className={`absolute top-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-full text-[11px] font-medium pointer-events-none ${
                soldOut
                  ? 'bg-[#3A1626] text-[#FFF6F9]'
                  : 'bg-[#D13069] text-white'
              }`}
            >
              {badgeText}
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void toggleWishlist(product.id);
            }}
            aria-label={
              saved
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            aria-pressed={saved}
            className="absolute bottom-2.5 right-2.5 z-10 w-10 h-10 rounded-full bg-[#FFF6F9]/95 border border-[#F5C3D3] shadow-sm flex items-center justify-center text-[#3A1626] hover:border-[#D13069] transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                saved ? 'fill-[#D13069] text-[#D13069]' : 'text-[#3A1626]'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Product Title (Jost 500), Berry Bodoni Price, Pill Add to Cart CTA */}
      <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-1">
          <h3 className="font-body text-sm sm:text-base font-medium text-[#3A1626] leading-snug">
            <a
              href={`#/product/${product.id}`}
              onClick={(e) => {
                e.preventDefault();
                onOpenProduct(product.id);
              }}
              className="hover:text-[#D13069] transition-colors"
            >
              {product.name}
            </a>
          </h3>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-base sm:text-lg font-bold text-[#D13069] tabular-nums">
              {formatNaira(product.priceNaira)}
            </p>
            {(product.ratingCount ?? 0) > 0 && (
              <span className="text-xs font-medium text-[#3A1626] tabular-nums">
                ★ {Number(product.ratingAverage || 5).toFixed(1)} ({product.ratingCount})
              </span>
            )}
          </div>

          {!soldOut && availableStock > 0 && availableStock <= lowStockLimit && (
            <p className="text-xs font-medium text-[#9C1F4C]">
              Only {availableStock} left
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={soldOut}
          className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
            soldOut
              ? 'bg-[#F5C3D3] text-[#7C5666] cursor-not-allowed'
              : justAdded
                ? 'bg-[#9C1F4C] text-white active:scale-[0.98] cursor-pointer'
                : 'bg-[#D13069] hover:bg-[#9C1F4C] text-white active:scale-[0.98] cursor-pointer'
          }`}
        >
          {soldOut ? (
            <span>Sold out</span>
          ) : justAdded ? (
            <>
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Added</span>
            </>
          ) : (
            <span>Add to cart</span>
          )}
        </button>
      </div>
    </article>
  );
};
