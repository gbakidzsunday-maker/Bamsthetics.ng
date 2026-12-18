import { useEffect, useState } from 'react';
import { apiFetch, formatNaira } from './store';

/** One row for the delivery list: a location, or the pickup point. Fees depend on order weight. */
export interface ShippingDisplayZone {
  id: string;
  name: string;
  area: string;
  eta: string;
  feeLabel: string;
}

interface ApiBand {
  position: number;
  maxWeightGrams: number | null;
  feeNaira: number;
}

interface ApiLocation {
  id: string;
  name: string;
  area: string;
  eta: string;
  bands: ApiBand[];
}

interface ApiResponse {
  locations: ApiLocation[];
  pickup: { name: string; area: string; eta: string; feeNaira: number };
}

function feeLabelFor(bands: ApiBand[]): string {
  if (bands.length === 0) return 'Ask us';
  const fees = bands.map((b) => b.feeNaira);
  const min = Math.min(...fees);
  const max = Math.max(...fees);
  if (min === max) return min === 0 ? 'Free' : formatNaira(min);
  return `${formatNaira(min)} – ${formatNaira(max)}`;
}

let cache: ShippingDisplayZone[] | null = null;
let pending: Promise<ShippingDisplayZone[] | null> | null = null;

async function fetchZones(): Promise<ShippingDisplayZone[] | null> {
  if (cache) return cache;
  if (!pending) {
    pending = apiFetch<ApiResponse>('/shipping-locations').then((res) => {
      pending = null;
      if (!res.ok || !res.data) return null;
      const rows: ShippingDisplayZone[] = [
        {
          id: 'pickup',
          name: res.data.pickup.name,
          area: res.data.pickup.area,
          eta: res.data.pickup.eta,
          feeLabel: 'Free',
        },
        ...res.data.locations.map((loc) => ({
          id: loc.id,
          name: loc.name,
          area: loc.area,
          eta: loc.eta,
          feeLabel: feeLabelFor(loc.bands),
        })),
      ];
      cache = rows;
      return rows;
    });
  }
  return pending;
}

/** Returns the delivery list from the server. `null` while loading or when the request failed. */
export function useShippingZones(): ShippingDisplayZone[] | null {
  const [zones, setZones] = useState<ShippingDisplayZone[] | null>(cache);
  useEffect(() => {
    let active = true;
    if (!cache) {
      void fetchZones().then((rows) => {
        if (active) setZones(rows);
      });
    }
    return () => {
      active = false;
    };
  }, []);
  return zones;
}
