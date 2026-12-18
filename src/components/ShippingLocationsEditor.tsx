import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatNaira } from '../data/store';

interface Band {
  position: number;
  maxWeightGrams: number | null;
  feeNaira: number;
}

interface ShippingLocation {
  id: string;
  name: string;
  area: string;
  eta: string;
  states: string[];
  cities: string[];
  isCatchAll: boolean;
  priority: number;
  active: boolean;
  bands: Band[];
}

interface BandDraft {
  maxWeightGrams: string; // blank = no upper limit (only the last band may be blank)
  feeNaira: string;
}

interface Draft {
  id: string | null;
  name: string;
  area: string;
  eta: string;
  states: string;
  cities: string;
  isCatchAll: boolean;
  priority: string;
  active: boolean;
  bands: BandDraft[];
}

const splitList = (text: string) =>
  text
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const emptyDraft = (): Draft => ({
  id: null,
  name: '',
  area: '',
  eta: '',
  states: '',
  cities: '',
  isCatchAll: false,
  priority: '100',
  active: true,
  bands: [{ maxWeightGrams: '', feeNaira: '' }],
});

const toDraft = (loc: ShippingLocation): Draft => ({
  id: loc.id,
  name: loc.name,
  area: loc.area,
  eta: loc.eta,
  states: loc.states.join(', '),
  cities: loc.cities.join(', '),
  isCatchAll: loc.isCatchAll,
  priority: String(loc.priority),
  active: loc.active,
  bands: loc.bands.map((b) => ({
    maxWeightGrams: b.maxWeightGrams === null ? '' : String(b.maxWeightGrams),
    feeNaira: String(b.feeNaira),
  })),
});

const toPayload = (d: Draft) => ({
  name: d.name.trim(),
  area: d.area.trim(),
  eta: d.eta.trim(),
  states: splitList(d.states),
  cities: splitList(d.cities),
  isCatchAll: d.isCatchAll,
  priority: Number(d.priority) || 100,
  active: d.active,
  bands: d.bands.map((b) => ({
    maxWeightGrams: b.maxWeightGrams.trim() === '' ? null : Number(b.maxWeightGrams),
    feeNaira: Number(b.feeNaira) || 0,
  })),
});

const inputClass =
  'w-full px-3 py-2 min-h-[40px] rounded-lg bg-[#FCE7EE]/45 border border-[#F5C3D3] text-sm text-[#3A1626]';

export const ShippingLocationsEditor: React.FC = () => {
  const [locations, setLocations] = useState<ShippingLocation[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<{ locations: ShippingLocation[] }>('/admin/shipping-locations');
    if (res.ok && res.data) setLocations(res.data.locations);
    else setError(res.error || 'Could not load shipping locations.');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setBand = (idx: number, patch: Partial<BandDraft>) =>
    setDraft((d) => (d ? { ...d, bands: d.bands.map((b, i) => (i === idx ? { ...b, ...patch } : b)) } : d));

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setError('');
    setMessage('');
    const payload = toPayload(draft);
    const res = draft.id
      ? await apiFetch(`/admin/shipping-locations/${draft.id}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await apiFetch('/admin/shipping-locations', { method: 'POST', body: JSON.stringify(payload) });
    setSaving(false);
    if (!res.ok) {
      setError(res.error || 'Could not save this location.');
      return;
    }
    setDraft(null);
    setMessage('Shipping location saved.');
    await load();
  };

  const remove = async (loc: ShippingLocation) => {
    if (!window.confirm(`Delete ${loc.name}? Addresses in it will fall back to the catch-all location.`)) return;
    const res = await apiFetch(`/admin/shipping-locations/${loc.id}`, { method: 'DELETE' });
    if (!res.ok) {
      setError(res.error || 'Could not delete this location.');
      return;
    }
    setMessage('Shipping location deleted.');
    await load();
  };

  return (
    <div className="bg-[#FFF6F9] border border-[#F5C3D3] rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-[#3A1626]">Shipping locations & fees</h3>
        <button
          type="button"
          onClick={() => setDraft(emptyDraft())}
          className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] cursor-pointer"
        >
          Add location
        </button>
      </div>
      <p className="text-xs text-[#7C5666]">
        An address matches a location by city first, then by state, then the catch-all. Fees depend on the
        order's total weight: each band covers orders up to its weight, and the last band has no limit.
      </p>

      {message && <p className="text-xs text-[#3A1626]">{message}</p>}
      {error && <p role="alert" className="text-xs text-[#9C1F4C]">{error}</p>}

      <div className="space-y-2">
        {locations.map((loc) => (
          <div key={loc.id} className="p-3 rounded-lg bg-white/60 border border-[#F5C3D3] text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-[#3A1626]">{loc.name}</span>{' '}
                <span className="text-xs text-[#7C5666]">
                  {loc.isCatchAll
                    ? '· catch-all'
                    : [...loc.cities, ...loc.states].join(', ') || '· no match rule'}
                  {!loc.active && ' · disabled'}
                </span>
                <div className="text-xs text-[#7C5666]">
                  {loc.bands
                    .map((b) =>
                      b.maxWeightGrams === null
                        ? `over ${loc.bands[loc.bands.indexOf(b) - 1]?.maxWeightGrams ?? 0} g: ${formatNaira(b.feeNaira)}`
                        : `up to ${b.maxWeightGrams} g: ${formatNaira(b.feeNaira)}`
                    )
                    .join(' · ')}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDraft(toDraft(loc))}
                  className="px-3 py-1 rounded-lg border border-[#F5C3D3] text-xs text-[#3A1626] cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void remove(loc)}
                  className="px-3 py-1 rounded-lg border border-[#F5C3D3] text-xs text-[#9C1F4C] cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
        {locations.length === 0 && <p className="text-xs text-[#7C5666]">No shipping locations yet.</p>}
      </div>

      {draft && (
        <div className="p-4 rounded-lg bg-white border border-[#F5C3D3] space-y-3">
          <h4 className="font-semibold text-[#3A1626]">{draft.id ? 'Edit location' : 'New location'}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">Name</label>
              <input className={inputClass} value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">Area (shown to customers)</label>
              <input className={inputClass} value={draft.area}
                onChange={(e) => setDraft({ ...draft, area: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">Delivery time</label>
              <input className={inputClass} value={draft.eta} placeholder="e.g. 2–3 working days"
                onChange={(e) => setDraft({ ...draft, eta: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">Priority (lower wins)</label>
              <input type="number" min={0} className={inputClass} value={draft.priority}
                onChange={(e) => setDraft({ ...draft, priority: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">States (comma separated)</label>
              <input className={inputClass} value={draft.states} placeholder="e.g. ogun, oyo"
                onChange={(e) => setDraft({ ...draft, states: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A1626] mb-1">Cities (comma separated)</label>
              <input className={inputClass} value={draft.cities} placeholder="e.g. abeokuta"
                onChange={(e) => setDraft({ ...draft, cities: e.target.value })} />
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-[#3A1626]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={draft.isCatchAll}
                onChange={(e) => setDraft({ ...draft, isCatchAll: e.target.checked })} />
              Catch-all (any address no other location matches)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={draft.active}
                onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
              Active
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#3A1626]">Weight bands</p>
            {draft.bands.map((band, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input className={`${inputClass} col-span-5`} type="number" min={1} placeholder="Up to (grams)"
                  value={band.maxWeightGrams}
                  onChange={(e) => setBand(idx, { maxWeightGrams: e.target.value })} />
                <input className={`${inputClass} col-span-4`} type="number" min={0} placeholder="Fee (₦)"
                  value={band.feeNaira}
                  onChange={(e) => setBand(idx, { feeNaira: e.target.value })} />
                <button type="button"
                  onClick={() => setDraft({ ...draft, bands: draft.bands.filter((_, i) => i !== idx) })}
                  disabled={draft.bands.length === 1}
                  className="col-span-3 px-2 py-2 rounded-lg border border-[#F5C3D3] text-xs text-[#9C1F4C] disabled:opacity-40 cursor-pointer">
                  Remove
                </button>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button"
                onClick={() => setDraft({ ...draft, bands: [...draft.bands, { maxWeightGrams: '', feeNaira: '' }] })}
                className="px-3 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] cursor-pointer">
                Add band
              </button>
              <span className="text-[11px] text-[#7C5666]">
                Leave "Up to" blank on the last band only. Limits must increase from one band to the next.
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <button type="button" disabled={saving} onClick={() => void save()}
              className="px-4 py-2 rounded-lg bg-[#D13069] hover:bg-[#9C1F4C] text-white text-sm font-medium disabled:opacity-60 cursor-pointer">
              {saving ? 'Saving…' : 'Save location'}
            </button>
            <button type="button" onClick={() => setDraft(null)}
              className="px-4 py-2 rounded-lg border border-[#F5C3D3] text-sm text-[#3A1626] cursor-pointer">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
