'use client';

import type { ReactNode } from 'react';
import { ArrowLeftRight, Minus, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { comparisonModalWidthClass } from '../core/comparison-tokens';
import { cn } from '@/lib/utils';

interface ComparisonShellProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMinimize: () => void;
  onClose: () => void;
  title: string;
  description: string;
  selectionCount: number;
  minimizeLabel: string;
  closeLabel: string;
  onCloseAutoFocus?: (event: Event) => void;
  children: ReactNode;
}

/**
 * Shared Unified Comparison Shell (V4.1) for WebApp & PWA.
 * Provides institutional blue header, adaptive desktop width,
 * single-scroll body container, and distinct Minimize vs Close controls.
 */
export function ComparisonShell({
  open,
  onOpenChange,
  onMinimize,
  onClose,
  title,
  description,
  selectionCount,
  minimizeLabel,
  closeLabel,
  onCloseAutoFocus,
  children,
}: ComparisonShellProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        className={cn(
          'flex h-[100dvh] max-h-[100dvh] w-full flex-col gap-0 overflow-hidden rounded-none border-0 bg-white p-0 pl-0 pr-0 pt-0 pb-0 shadow-2xl sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl sm:border sm:border-slate-200/80 sm:pl-0 sm:pr-0',
          comparisonModalWidthClass(selectionCount)
        )}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <header className="flex min-h-[54px] shrink-0 items-center justify-between gap-2 bg-gradient-to-r from-blue-700 via-blue-600 to-blue-700 px-3 pt-[max(10px,var(--sat))] pb-2.5 text-white sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white"
              aria-hidden="true"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-[17px] font-semibold leading-[22px] text-white sm:text-[19px] sm:leading-[26px]">
                {title}
              </DialogTitle>
              <DialogDescription className="sr-only sm:not-sr-only sm:mt-0.5 sm:truncate sm:text-xs sm:text-blue-100">
                {description}
              </DialogDescription>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={onMinimize}
              aria-label={minimizeLabel}
              title={minimizeLabel}
              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-blue-100 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Minus className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              title={closeLabel}
              className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-blue-100 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

