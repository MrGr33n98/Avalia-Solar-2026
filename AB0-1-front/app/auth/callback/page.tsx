'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

import { useAuth } from '@/contexts/AuthContext';
import { useAuthCopy } from '@/components/i18n/useAuthCopy';
import { setAuthSessionHint } from '@/lib/api';

type CallbackStatus = 'loading' | 'success' | 'pending_approval' | 'inactive' | 'error';

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refreshAuth, getPostLoginDestination } = useAuth();
  const { t } = useAuthCopy();

  const [status, setStatus] = useState<CallbackStatus>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inactiveReason, setInactiveReason] = useState<string | null>(null);
  const refreshCalled = useRef(false);
  const redirecting = useRef(false);

  const handleRetry = async () => {
    setStatus('loading');
    setErrorMessage(null);
    setAuthSessionHint();
    const ok = await refreshAuth({ force: true });
    if (!ok && !user) {
      setErrorMessage(t('Não foi possível carregar sua sessão após o login. Tente novamente.'));
      setStatus('error');
    }
  };

  // Step 1: parse URL params and kick off auth refresh on success
  useEffect(() => {
    const rawStatus = searchParams.get('status');
    const rawMessage = searchParams.get('message');
    const rawReason = searchParams.get('reason');

    if (rawStatus === 'pending_approval') {
      setStatus('pending_approval');
      return;
    }

    if (rawStatus === 'inactive') {
      setInactiveReason(rawReason ? decodeURIComponent(rawReason) : null);
      setStatus('inactive');
      return;
    }

    if (rawStatus === 'error') {
      setErrorMessage(
        rawMessage ? decodeURIComponent(rawMessage) : t('Ocorreu um erro durante o login.')
      );
      setStatus('error');
      return;
    }

    if (rawStatus === 'success') {
      if (refreshCalled.current) return;
      refreshCalled.current = true;

      // OAuth credentials are stored in HttpOnly cookies, so client-side code
      // cannot detect them through document.cookie. Mark the session as
      // possible before asking AuthContext to validate it against /auth/me.
      // A failed validation clears this hint again inside AuthContext.
      setAuthSessionHint();

      refreshAuth().then((ok) => {
        if (!ok) {
          // If user was populated concurrently or already present, do not show false error
          if (!user) {
            setErrorMessage(t('Não foi possível carregar sua sessão após o login. Tente novamente.'));
            setStatus('error');
          }
        }
        // On success: status stays 'loading' while user state propagates,
        // then the next effect will route the user.
      });
      return;
    }

    // No recognized status — redirect to login
    router.replace('/login');
  }, [searchParams, refreshAuth, router, user, t]);

  // Step 2: once user is loaded after a successful refresh or arrived concurrently, route them
  useEffect(() => {
    if (redirecting.current) return;
    if (!user) return;

    const rawStatus = searchParams.get('status');
    if (rawStatus === 'success' || !rawStatus) {
      redirecting.current = true;
      setStatus('loading');
      void getPostLoginDestination(user).then((destination) => {
        router.replace(destination);
      });
    }
  }, [user, searchParams, router, getPostLoginDestination]);

  // --- Render ---

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center space-y-4">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-gray-600 text-sm">{t('Finalizando login...')}</p>
        </div>
      </div>
    );
  }

  if (status === 'pending_approval') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center space-y-4">
          <div className="w-14 h-14 bg-yellow-100 rounded-full flex items-center justify-center mx-auto">
            <svg
              className="w-7 h-7 text-yellow-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-gray-900">{t('Aguardando aprovação')}</h1>
          <p className="text-gray-500 text-sm leading-relaxed">
            {t(
              'Sua conta está pendente de aprovação pelo administrador. Você receberá um e-mail assim que sua conta for aprovada.'
            )}
          </p>
          <Link href="/login" className="inline-block mt-2 text-blue-600 hover:underline text-sm">
            {t('Voltar ao login')}
          </Link>
        </div>
      </div>
    );
  }

  if (status === 'inactive') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center space-y-4">
          <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto">
            <svg
              className="w-7 h-7 text-red-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
              />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-gray-900">{t('Conta inativa')}</h1>
          <p className="text-gray-500 text-sm leading-relaxed">
            {inactiveReason
              ? t('Sua conta está com o status "{reason}".', { reason: inactiveReason })
              : t('Sua conta está inativa.')}{' '}
            {t('Entre em contato com o suporte para mais informações.')}
          </p>
          <Link href="/login" className="inline-block mt-2 text-blue-600 hover:underline text-sm">
            {t('Voltar ao login')}
          </Link>
        </div>
      </div>
    );
  }

  // error
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center space-y-4">
        <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto">
          <svg
            className="w-7 h-7 text-red-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </div>
        <h1 className="text-xl font-semibold text-gray-900">{t('Erro no login')}</h1>
        <p className="text-gray-500 text-sm leading-relaxed">
          {errorMessage || t('Ocorreu um erro durante o login. Por favor, tente novamente.')}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleRetry}
            className="w-full sm:w-auto px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            {t('Tentar novamente')}
          </button>
          <Link
            href="/login"
            className="w-full sm:w-auto px-4 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 transition-colors"
          >
            {t('Voltar ao login')}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  const { t } = useAuthCopy();
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center space-y-4">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-gray-600 text-sm">{t('Carregando...')}</p>
          </div>
        </div>
      }
    >
      <AuthCallbackContent />
    </Suspense>
  );
}
