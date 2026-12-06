// components/ui/Input.tsx
// Input chuẩn thiết kế tokens: var(--primary), var(--ink), var(--line), var(--primary)

import React, { useId } from 'react';
import { clsx } from 'clsx';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  helperText?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  helperText,
  className,
  id,
  'aria-describedby': description,
  'aria-invalid': invalid,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const feedback = error || hint || helperText;
  const feedbackId = feedback ? `${inputId}-feedback` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-caption font-semibold text-[var(--lb-text)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-describedby={[description, feedbackId].filter(Boolean).join(' ') || undefined}
        aria-invalid={error ? true : invalid}
        className={clsx(
          'w-full px-3.5 min-h-[52px] rounded-[12px] border text-body-sm text-[var(--lb-text)] bg-[var(--lb-surface-2)] transition-all placeholder:text-[var(--lb-muted)]',
          'focus:outline-none focus:ring-2 focus:ring-[var(--lb-blue)] focus:border-[var(--lb-blue)]',
          error ? 'border-[var(--lb-error)] bg-[var(--lb-surface)]' : 'border-[var(--lb-border)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
      {feedback && (
        <span id={feedbackId} role={error ? 'alert' : undefined} className={error ? 'text-label font-medium text-[var(--lb-error)]' : 'text-label text-[var(--lb-muted)]'}>
          {feedback}
        </span>
      )}
    </div>
  );
};

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  helperText?: string;
}

export const Textarea: React.FC<TextareaProps> = ({
  label,
  error,
  hint,
  helperText,
  className,
  id,
  'aria-describedby': description,
  'aria-invalid': invalid,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const feedback = error || hint || helperText;
  const feedbackId = feedback ? `${inputId}-feedback` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-caption font-semibold text-[var(--lb-text)]">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        aria-describedby={[description, feedbackId].filter(Boolean).join(' ') || undefined}
        aria-invalid={error ? true : invalid}
        className={clsx(
          'w-full px-3.5 py-2.5 rounded-[12px] border text-body-sm text-[var(--lb-text)] bg-[var(--lb-surface-2)] transition-all resize-none placeholder:text-[var(--lb-muted)]',
          'focus:outline-none focus:ring-2 focus:ring-[var(--lb-blue)] focus:border-[var(--lb-blue)]',
          error ? 'border-[var(--lb-error)] bg-[var(--lb-surface)]' : 'border-[var(--lb-border)]',
          className
        )}
        rows={3}
        {...props}
      />
      {feedback && (
        <span id={feedbackId} role={error ? 'alert' : undefined} className={error ? 'text-label font-medium text-[var(--lb-error)]' : 'text-label text-[var(--lb-muted)]'}>
          {feedback}
        </span>
      )}
    </div>
  );
};
