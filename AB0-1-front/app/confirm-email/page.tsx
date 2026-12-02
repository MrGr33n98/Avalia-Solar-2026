'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { buildApiUrl } from '@/lib/api-config';
import { useAuthCopy } from '@/components/i18n/useAuthCopy';

function ConfirmEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useAuthCopy();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [autoLoginToken, setAutoLoginToken] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    const confirmEmail = async () => {
      try {
        // SEGURANÇA: Extrair token do hash fragment (não da query string)
        const hash = window.location.hash;
        
        // Bloquear tokens na URL (query string)
        const queryToken = searchParams.get('confirmation_token') || searchParams.get('token');
        if (queryToken) {
          console.error('[Security] Token detected in query string - blocking');
          setStatus('error');
          setMessage(t('Link inválido. Por favor, use o link enviado por email.'));
          // Remover token da URL
          window.history.replaceState({}, document.title, '/confirm-email');
          return;
        }

        // Extrair token do hash (#token=...)
        if (!hash || !hash.includes('token=')) {
          setStatus('error');
          setMessage(t('Token de confirmação não encontrado. Verifique o link no email.'));
          return;
        }

        const tokenMatch = hash.match(/token=([^&]+)/);
        if (!tokenMatch || !tokenMatch[1]) {
          setStatus('error');
          setMessage(t('Token inválido. Por favor, use o link enviado por email.'));
          return;
        }

        const token = decodeURIComponent(tokenMatch[1]);
        // Remover hash imediatamente da URL (segurança)
        window.history.replaceState({}, document.title, '/confirm-email');

        // Enviar token para backend via Authorization header
        const url = buildApiUrl('auth/confirm_email');
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`, // Token no header (seguro)
          },
          credentials: 'include', // Cookies httpOnly
        });

        // Capturar resposta bruta para debug se não for OK ou se não for JSON
        const contentType = response.headers.get('content-type');
        let data: any;
        
        if (contentType && contentType.includes('application/json')) {
          data = await response.json();
        } else {
          const text = await response.text();
          console.error('[ConfirmEmail] Non-JSON response received:', text);
          throw new Error(
            t('Resposta do servidor inválida ({status}). Por favor, contate o suporte.', {
              status: response.status,
            })
          );
        }

        if (response.ok) {
          setStatus('success');
          setMessage(data.message || t('Email confirmado com sucesso!'));

          // Se backend retornou token de sessão, armazenar
          if (data.auto_login && data.token) {
            setAutoLoginToken(data.token);
            setUserRole(data.user?.role || null);

            // Redirecionar para dashboard após 2 segundos
            setTimeout(() => {
              window.location.href = data.user?.role === 'review' ? '/review-dashboard' : '/select-company';
            }, 2000);
          } else {
            // Redirecionar para login após 3 segundos
            setTimeout(() => {
              router.push('/login');
            }, 3000);
          }
        } else {
          console.error('[ConfirmEmail] Confirmation failed:', data);
          setStatus('error');
          setMessage(data.message || t('Erro ao confirmar email. O link pode ter expirado.'));
        }
      } catch (error: any) {
        console.error('[ConfirmEmail] Unexpected error:', error);
        setStatus('error');
        setMessage(
          error.message || t('Erro inesperado ao confirmar email. Tente novamente mais tarde.')
        );
      }
    };

    confirmEmail();
  }, [searchParams, router, t]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">
            {status === 'loading' && t('Confirmando seu email...')}
            {status === 'success' && t('Email Confirmado!')}
            {status === 'error' && t('Erro na Confirmação')}
          </CardTitle>
          <CardDescription>
            {status === 'loading' && t('Por favor, aguarde um momento.')}
            {status === 'success' &&
              (autoLoginToken
                ? t('Você será redirecionado para o dashboard.')
                : t('Você será redirecionado para o login.'))}
            {status === 'error' && t('Verifique as informações abaixo.')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-center">
            {status === 'loading' && (
              <Loader2 className="h-16 w-16 text-blue-600 animate-spin" />
            )}
            {status === 'success' && (
              <CheckCircle2 className="h-16 w-16 text-green-600" />
            )}
            {status === 'error' && (
              <XCircle className="h-16 w-16 text-red-600" />
            )}
          </div>

          <p className="text-center text-sm text-gray-600">
            {message}
          </p>

          {status === 'error' && (
            <div className="space-y-2 pt-4">
              <Button
                onClick={() => router.push('/login')}
                className="w-full"
                variant="outline"
              >
                {t('Ir para Login')}
              </Button>
              <Button
                onClick={() => router.push('/login')}
                className="w-full"
              >
                {t('Voltar ao login para reenviar o e-mail')}
              </Button>
            </div>
          )}

          {status === 'success' && (
            <div className="pt-4">
              <Button
                onClick={() => router.push(autoLoginToken ? (userRole === 'review' ? '/review-dashboard' : '/select-company') : '/login')}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                {autoLoginToken ? t('Ir para Dashboard') : t('Fazer Login')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ConfirmEmailPage() {
  const { t } = useAuthCopy();
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">{t('Confirmando seu email...')}</CardTitle>
            <CardDescription>{t('Por favor, aguarde um momento.')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-center">
              <Loader2 className="h-16 w-16 text-blue-600 animate-spin" />
            </div>
          </CardContent>
        </Card>
      </div>
    }>
      <ConfirmEmailContent />
    </Suspense>
  );
}
