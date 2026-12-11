import React from 'react';
import { CheckCircle2, X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, onDismiss }) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-2rem)] bg-[#3A1626] text-white px-5 py-3 rounded-full border border-[#D13069] flex items-center gap-3 transition-opacity duration-200"
    >
      <CheckCircle2 className="w-4 h-4 text-[#F5C3D3] shrink-0" aria-hidden="true" />
      <span className="text-sm font-medium whitespace-nowrap truncate">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 text-[#F5C3D3] hover:text-white cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
