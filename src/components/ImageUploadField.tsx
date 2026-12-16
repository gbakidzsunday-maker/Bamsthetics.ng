import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { uploadAdminImage } from '../data/store';

interface ImageUploadFieldProps {
  value: string;
  onChange: (url: string) => void;
  folder: 'products' | 'categories' | 'variants';
  label?: string;
  compact?: boolean;
}

/** Admin control: pick an image from the computer, upload it, keep the returned URL. */
export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  value,
  onChange,
  folder,
  label,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File) => {
    setBusy(true);
    setError('');
    const res = await uploadAdminImage(file, folder);
    setBusy(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Upload failed. Please try again.');
      return;
    }
    onChange(res.data.url);
  };

  const size = compact ? 'w-10 h-11' : 'w-20 h-24';

  return (
    <div className="space-y-1.5">
      {label && (
        <span className="block text-[11px] text-[#7C5666]">{label}</span>
      )}
      <div className="flex items-center gap-2">
        <div
          className={`${size} rounded-lg overflow-hidden border border-[#F5C3D3] bg-[#FCE7EE] shrink-0 flex items-center justify-center`}
        >
          {value ? (
            <img src={value} alt="" className="w-full h-full object-cover" />
          ) : (
            <ImagePlus className="w-4 h-4 text-[#7C5666]" aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-col gap-1.5 min-w-0">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleFile(file);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 self-start px-2.5 py-1.5 rounded-lg border border-[#F5C3D3] bg-[#FCE7EE] text-xs font-medium text-[#3A1626] disabled:opacity-60 cursor-pointer"
          >
            {busy ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Uploading…
              </>
            ) : value ? (
              'Replace photo'
            ) : (
              'Upload photo'
            )}
          </button>
          {value && !busy && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 self-start text-[11px] text-[#9C1F4C] cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" /> Remove
            </button>
          )}
          {error && (
            <p role="alert" className="text-[11px] text-[#9C1F4C]">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
