import { X } from 'lucide-react';
// components/ui/Modal.tsx – Modal chuẩn thiết kế tokens: var(--primary), var(--ink), var(--line), var(--primary)
import React, { useEffect } from 'react';
import { clsx } from 'clsx';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  maxWidth,
  size,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const effectiveSize = size || maxWidth || 'md';
  const maxWClass = {
    sm: 'sm:max-w-sm',
    md: 'sm:max-w-md',
    lg: 'sm:max-w-lg',
    xl: 'sm:max-w-2xl',
  }[effectiveSize];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-overlay/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={clsx(
          'w-full bg-[var(--lb-surface)] rounded-t-[24px] sm:rounded-[24px] shadow-2xl border border-[var(--lb-border)] overflow-hidden flex flex-col max-h-[90dvh] safe-bottom',
          maxWClass
        )}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-[var(--lb-border)]" />
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--lb-border)] bg-[var(--lb-surface-2)]">
          <h3 className=" font-bold text-[var(--lb-text)] text-card">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--lb-muted)] hover:text-[var(--lb-text)] hover:bg-[var(--lb-surface)] w-8 h-8 rounded-full flex items-center justify-center text-body-sm font-bold transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X size={20} aria-hidden="true" className="inline-block align-middle shrink-0" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 text-caption text-[var(--lb-text)]">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-3 px-6 py-4 bg-[var(--lb-surface-2)] border-t border-[var(--lb-border)] flex-wrap">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
