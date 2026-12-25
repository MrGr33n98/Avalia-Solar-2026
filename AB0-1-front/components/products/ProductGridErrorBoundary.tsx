'use client';

import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import * as Sentry from '@sentry/nextjs';
import Link from 'next/link';
import { AlertTriangle, Building2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ProductGridErrorBoundaryProps {
  children: ReactNode;
  title: string;
  description: string;
  retryLabel: string;
  companiesLabel: string;
  resetKey?: string;
  onRetry?: () => void;
}

interface ProductGridErrorBoundaryState {
  hasError: boolean;
}

/**
 * Error Boundary isolado exclusivamente para a grade de produtos.
 * Mantém preservados o H1 institucional, a busca, os filtros e a navegação do catálogo.
 */
export class ProductGridErrorBoundary extends Component<
  ProductGridErrorBoundaryProps,
  ProductGridErrorBoundaryState
> {
  state: ProductGridErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ProductGridErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ProductGridErrorBoundary] Grid render error:', error, errorInfo);
    Sentry.captureException(error, {
      tags: {
        errorBoundary: 'products_grid',
        route: '/products',
      },
      extra: {
        componentStack: errorInfo.componentStack,
      },
    });
  }

  componentDidUpdate(prevProps: ProductGridErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false });
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          data-testid="products-grid-error-boundary"
          className="mx-auto flex max-w-2xl flex-col items-center rounded-2xl border border-amber-200 bg-white px-6 py-12 text-center shadow-sm"
        >
          <div className="mb-4 rounded-full bg-amber-50 p-3 text-amber-600">
            <AlertTriangle className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">{this.props.title}</h2>
          <p className="mt-2 max-w-md text-sm text-slate-600">{this.props.description}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              onClick={this.handleRetry}
              className="gap-2 bg-blue-600 text-white hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {this.props.retryLabel}
            </Button>
            <Button variant="outline" asChild className="gap-2">
              <Link href="/companies">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                {this.props.companiesLabel}
              </Link>
            </Button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}

