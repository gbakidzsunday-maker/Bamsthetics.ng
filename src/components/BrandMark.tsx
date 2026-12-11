import React, { useState } from 'react';

interface BrandMonogramProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

/**
 * Stylized silhouette "B" monogram + ".ng" wordmark derived directly from the
 * Bamsthetics.ng logo identity: raspberry-pink (#D13069) on blush (#FCE7EE).
 */
export const BrandMonogram: React.FC<BrandMonogramProps> = ({
  size = 'md',
  showTagline = false,
}) => {
  const markSize = size === 'lg' ? 68 : size === 'sm' ? 34 : 46;

  return (
    <div className="inline-flex flex-col items-start select-none">
      <div className="inline-flex items-baseline gap-2.5">
        <svg
          width={markSize}
          height={markSize}
          viewBox="0 0 80 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Left vertical spine shaped as a graceful feminine silhouette */}
          <path
            d="M22 10C25.5 10 28 12.6 28 15.8C28 18.4 26.2 20.5 23.8 21.1C26.4 23.8 27.6 28.1 26.5 33.4C25.7 37.2 24.4 40.3 24.4 43.2C24.4 46.8 27.6 50.8 28.4 56.2C29.1 61.2 27.2 66.5 24.5 70H15.5C17.8 66.6 18.8 61.5 18.4 55.6C18 49.4 16.4 44.8 16.4 40.2C16.4 35.1 18.5 30.8 18.5 26.3C18.5 22.9 16.8 20.1 15.2 18.2C14.1 16.9 14.3 14.2 15.8 12.2C17.3 10.6 19.6 10 22 10Z"
            fill="#D13069"
          />
          {/* Upper & lower serif bowls of the "B" */}
          <path
            d="M25 12.5H42.5C52.6 12.5 59.5 17.6 59.5 25.5C59.5 31.8 55.1 36.2 48.2 37.8C56.8 39.2 62.5 44.8 62.5 52.8C62.5 62.8 54.1 69.5 41.8 69.5H24.5V65.5H40.2C48.8 65.5 54 60.4 54 52.5C54 44.6 48.5 39.8 39.5 39.8H26.5V35.8H38.5C46.5 35.8 51.2 31.6 51.2 25.4C51.2 19.3 46.5 16.2 39 16.2H25V12.5Z"
            fill="#D13069"
          />
          {/* ".ng" detail tucked beside the lower serif */}
          <text
            x="64"
            y="68"
            fill="#D13069"
            fontFamily="Bodoni Moda, Georgia, serif"
            fontWeight="700"
            fontSize="12"
            letterSpacing="0.02em"
          >
            .ng
          </text>
        </svg>
        <span
          className={`font-display font-bold tracking-tight text-[#D13069] leading-none ${
            size === 'lg' ? 'text-3xl sm:text-4xl' : size === 'sm' ? 'text-xl' : 'text-2xl'
          }`}
        >
          Bamsthetics.ng
        </span>
      </div>
      {showTagline && (
        <span className="tagline-caps text-[11px] sm:text-xs text-[#D13069] mt-2 font-semibold">
          Pretty things for pretty lives
        </span>
      )}
    </div>
  );
};

interface ProductImageProps {
  src?: string;
  alt: string;
  titleFallback: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  width?: number;
  height?: number;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  titleFallback,
  className = '',
  loading = 'lazy',
  width = 400,
  height = 500,
}) => {
  const [failed, setFailed] = useState(false);
  const initialLetter =
    (titleFallback || alt || 'B').trim().charAt(0).toUpperCase() || 'B';

  if (failed || !src) {
    return (
      <div
        className={`w-full h-full flex items-center justify-center bg-[#F5C3D3] text-[#9C1F4C] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-display text-5xl sm:text-6xl font-bold uppercase tracking-tight">
          {initialLetter}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};
