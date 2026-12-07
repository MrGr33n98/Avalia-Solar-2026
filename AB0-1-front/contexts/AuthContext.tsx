'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as Sentry from '@sentry/nextjs';

import {
  User,
  ReviewerProfileResponse,
  authApi,
  clearAuthSessionHint,
  companyAccessApi,
  hasPossibleAuthSession,
  invalidateAuthRefresh,
  setAuthSessionHint,
  reviewerProfileApi,
  getErrorStatus,
} from '@/lib/api';
import { getApiOrigin } from '@/lib/api-config';
import { getSocialAuthOrigin } from '@/lib/routing/surface-origins';
import { identify, track, reset, updateContext } from '@/lib/analytics/lazy';
import { handleUserIdentified } from '@/lib/analytics/identity-stitch';
import {
  getEmailDomain,
  isInternalEmail,
  markDeviceAsInternal,
} from '@/lib/analytics/internal-traffic';
import { getSessionId } from '@/lib/analytics/session';
import { getApiErrorMessage } from '@/lib/api-error';
import { logError } from '@/lib/error-handler';
import { resolveCompanyId, resolvePostAuthDestination } from '@/lib/auth/post-auth-destination';
import { resolveSurfaceFromHost, ProductSurface } from '@/lib/host-context';
import { clearRealtimeAuthToken, setRealtimeAuthToken } from '@/lib/realtime-auth';
import { invalidateAnalyticsAvailability } from '@/lib/api-analytics';

export interface CheckAuthOptions {
  force?: boolean;
}

interface AuthContextType {
  user: User | null;
  reviewerProfile: ReviewerProfileResponse['profile'] | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  getPostLoginDestination: (user: User, returnTo?: string | null, surface?: ProductSurface) => Promise<string>;
  logout: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithFacebook: () => Promise<void>;
  signInWithLinkedIn: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  resetPassword: (token: string, password: string, passwordConfirmation?: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  refreshAuth: (options?: CheckAuthOptions) => Promise<boolean>;
  checkAuth: (options?: CheckAuthOptions) => Promise<User | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [reviewerProfile, setReviewerProfile] = useState<ReviewerProfileResponse['profile'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAuthenticated = !!user;
  const authRequestId = useRef(0);
  const authGenerationRef = useRef(0);
  const latestCompletedRequestId = useRef(0);
  const latestAuthenticatedUserRef = useRef<User | null>(null);
  const inFlightCheckPromiseRef = useRef<Promise<User | null> | null>(null);
  const inFlightRequestIdRef = useRef<number | null>(null);
  const currentUserRef = useRef<User | null>(null);
  const stitchedIdentitySignature = useRef<string | null>(null);

  const nextAuthRequest = useCallback(() => {
    authRequestId.current += 1;
    return authRequestId.current;
  }, []);

  const bumpAuthGeneration = useCallback(() => {
    authGenerationRef.current += 1;
    inFlightCheckPromiseRef.current = null;
    inFlightRequestIdRef.current = null;
    latestAuthenticatedUserRef.current = null;
    currentUserRef.current = null;
  }, []);

  useEffect(() => {
    currentUserRef.current = user;
    if (user) {
      latestAuthenticatedUserRef.current = user;
    }
  }, [user]);

  useEffect(() => {
    const handleSessionExpired = () => {
      bumpAuthGeneration();
      nextAuthRequest();
      invalidateAnalyticsAvailability();
      clearAuthSessionHint();
      clearRealtimeAuthToken();
      reset();
      setUser(null);
      setLoading(false);
      setError('Sua sessão expirou. Faça login novamente.');
    };

    window.addEventListener('avalia:auth-session-expired', handleSessionExpired);
    return () => window.removeEventListener('avalia:auth-session-expired', handleSessionExpired);
  }, [nextAuthRequest, bumpAuthGeneration]);

  useEffect(() => {
    if (user?.id) {
      const sessionId = getSessionId();
      const companyId = user.company_id ? String(user.company_id) : undefined;
      const trackedAt = new Date().toISOString();
      const stitchSignature = [String(user.id), companyId ?? '', sessionId].join(':');

      const isAdmin = user.role === 'admin';
      const isCrmStaff = Boolean(user.crm_access || (user.sales_capabilities && user.sales_capabilities.length > 0));
      const isInternalTeam = isAdmin || isCrmStaff || isInternalEmail(user.email);
      const emailDomain = getEmailDomain(user.email);
      const actorClass = isInternalTeam
        ? 'internal_staff'
        : user.role === 'company'
          ? 'external_company'
          : 'external_buyer';

      if (typeof window !== 'undefined') {
        updateContext({
          traffic_actor_class: actorClass,
          is_internal: isInternalTeam,
          is_admin: isAdmin,
          is_employee: isCrmStaff,
          company_id: companyId,
        });
        if (isAdmin) localStorage.setItem('is_admin_user', 'true');
        if (isCrmStaff) localStorage.setItem('is_employee_user', 'true');
        if (isInternalTeam) markDeviceAsInternal();
      }

      if (stitchedIdentitySignature.current !== stitchSignature) {
        stitchedIdentitySignature.current = stitchSignature;

        identify(String(user.id), {
          role: user.role,
          company_id: companyId,
          is_internal: isInternalTeam,
          email_domain: emailDomain,
          traffic_actor_class: actorClass,
        });

        void handleUserIdentified({
          id: String(user.id),
          role: user.role,
          company_id: companyId,
          is_internal: isInternalTeam,
          email_domain: emailDomain,
          traffic_actor_class: actorClass,
          session_id: sessionId,
          tracked_at: trackedAt,
        }).catch((stitchError) => {
          logError(stitchError instanceof Error ? stitchError : new Error(String(stitchError)), {
            action: 'identity_stitch_failed',
            metadata: { user_id: user.id, company_id: companyId, session_id: sessionId },
          });
        });
      }

      Sentry.setUser({
        id: String(user.id),
        role: user.role,
      });
    } else {
      stitchedIdentitySignature.current = null;
      Sentry.setUser(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('is_admin_user');
        localStorage.removeItem('is_employee_user');
        // Preserve is_internal_team so team devices remain filtered even when browsing logged out.
      }
      updateContext({
        traffic_actor_class: 'unknown',
        is_internal: false,
        is_admin: false,
        is_employee: false,
        company_id: undefined,
      });
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    if (user && user.role === 'review') {
      reviewerProfileApi.get()
        .then((res) => {
          if (active) setReviewerProfile(res?.profile || null);
        })
        .catch(() => {
          if (active) setReviewerProfile(null);
        });
    } else {
      setReviewerProfile(null);
    }
    return () => {
      active = false;
    };
  }, [user]);

  const checkAuth = useCallback(
    async (options?: CheckAuthOptions): Promise<User | null> => {
      // 1. Single-flight deduplication: return existing promise if check is in-flight and not forced
      if (!options?.force && inFlightCheckPromiseRef.current) {
        if (process.env.NODE_ENV !== 'production') {
          // eslint-disable-next-line no-console
          console.debug('[Auth] auth_check_deduplicated: reusing in-flight check');
        }
        return inFlightCheckPromiseRef.current;
      }

      const requestId = nextAuthRequest();
      const generationAtStart = authGenerationRef.current;
      const startTime = Date.now();

      if (process.env.NODE_ENV !== 'production') {
        // eslint-disable-next-line no-console
        console.debug('[Auth] auth_check_started', {
          requestId,
          generation: generationAtStart,
          force: Boolean(options?.force),
        });
      }

      setLoading(true);
      setError(null);

      if (!hasPossibleAuthSession()) {
        if (generationAtStart === authGenerationRef.current) {
          latestAuthenticatedUserRef.current = null;
          currentUserRef.current = null;
          setUser(null);
          setLoading(false);
        }
        return null;
      }

      inFlightRequestIdRef.current = requestId;
      const checkPromise = (async (): Promise<User | null> => {
        try {
          const userData = await authApi.me();

          // Invalidation check (e.g. logout happened while request was in-flight)
          if (generationAtStart !== authGenerationRef.current) {
            return null;
          }

          if (userData) {
            latestAuthenticatedUserRef.current = userData;
            currentUserRef.current = userData;
            latestCompletedRequestId.current = requestId;
            setUser(userData);
            setAuthSessionHint();
            setError(null);
            return userData;
          }

          // Request returned unauthenticated / null
          // Only clear state if this request is at least as new as any completed request
          // and no newer request has already authenticated a user in this generation
          if (
            requestId >= latestCompletedRequestId.current &&
            (!latestAuthenticatedUserRef.current || requestId >= authRequestId.current)
          ) {
            latestAuthenticatedUserRef.current = null;
            currentUserRef.current = null;
            latestCompletedRequestId.current = requestId;
            setUser(null);
            clearAuthSessionHint();
          }

          // If another concurrent or newer check already authenticated the user,
          // return that authenticated user so caller does not receive a false negative!
          return latestAuthenticatedUserRef.current || null;
        } catch (authError) {
          if (generationAtStart !== authGenerationRef.current) {
            return null;
          }

          const status = getErrorStatus(authError);
          const isDefinitiveAuthFailure = status === 401 || status === 403;

          if (isDefinitiveAuthFailure) {
            if (
              requestId >= latestCompletedRequestId.current &&
              (!latestAuthenticatedUserRef.current || requestId >= authRequestId.current)
            ) {
              latestAuthenticatedUserRef.current = null;
              currentUserRef.current = null;
              latestCompletedRequestId.current = requestId;
              invalidateAnalyticsAvailability();
              setUser(null);
              setError(getApiErrorMessage(authError, 'Falha ao validar sessão.'));
              clearAuthSessionHint();
              clearRealtimeAuthToken();
            }
          } else {
            // Transient error (5xx, network, timeout) - keep hints and recoverable state
            setError('Não foi possível conectar ao servidor de autenticação. Verifique sua conexão.');
          }

          return latestAuthenticatedUserRef.current || null;
        } finally {
          if (generationAtStart === authGenerationRef.current) {
            if (requestId >= authRequestId.current || !inFlightCheckPromiseRef.current) {
              setLoading(false);
            }
          }
          if (inFlightRequestIdRef.current === requestId) {
            inFlightCheckPromiseRef.current = null;
          }
          if (process.env.NODE_ENV !== 'production') {
            // eslint-disable-next-line no-console
            console.debug('[Auth] auth_check_completed', {
              requestId,
              generation: generationAtStart,
              durationMs: Date.now() - startTime,
            });
          }
        }
      })();

      inFlightCheckPromiseRef.current = checkPromise;
      return checkPromise;
    },
    [nextAuthRequest]
  );

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const getPostLoginDestination = async (nextUser: User, returnTo?: string | null, surface?: ProductSurface) => {
    const currentHost = typeof window !== 'undefined' ? window.location.host : '';
    const currentSurface = surface || resolveSurfaceFromHost(currentHost);

    // Para role=company E role=review, primeiro verificar memberships empresariais.
    if (nextUser.role === 'company' || nextUser.role === 'review') {
      let activeMemberships: Array<{ company_id: number }> = [];
      try {
        const context = await companyAccessApi.context(undefined, {
          retries: 5,
          timeout: 25000,
          useClientCache: true,
        });
        activeMemberships = context?.active_memberships || [];
      } catch (routeError) {
        logError(routeError instanceof Error ? routeError : new Error(String(routeError)), {
          action: 'company_context_route_after_login_failed',
          metadata: { user_id: nextUser.id, role: nextUser.role },
        });
      }

      if (activeMemberships.length > 0) {
        const companyId = resolveCompanyId({
          userCompanyId: nextUser.company_id,
          membershipCompanyIds: activeMemberships.map((membership) => membership.company_id),
        });
        if (!companyId) return '/select-company';
        try {
          await companyAccessApi.selectActiveCompany(companyId);
        } catch {
          // noop
        }
        setUser((prev) => (prev ? { ...prev, company_id: companyId } : prev));
        return resolvePostAuthDestination({
          user: nextUser,
          surface: currentSurface,
          returnTo,
          activeCompanyId: companyId,
          activeMembershipsCount: activeMemberships.length,
          currentHost,
        });
      }

      // role=company sem memberships → onboarding
      if (nextUser.role === 'company') {
        return resolvePostAuthDestination({
          user: nextUser,
          surface: currentSurface,
          returnTo,
          activeMembershipsCount: 0,
          currentHost,
        });
      }
    }

    // role=review sem memberships empresariais → verificar perfil reviewer/creator
    if (nextUser.role === 'review') {
      try {
        const profileResponse = await reviewerProfileApi.get();
        const profile = profileResponse?.profile;
        return resolvePostAuthDestination({
          user: nextUser,
          surface: currentSurface,
          returnTo,
          activeMembershipsCount: 0,
          creatorEnabled: profile?.creator_enabled,
          creatorSlug: profile?.public_slug,
          currentHost,
        });
      } catch (profileError) {
        logError(profileError instanceof Error ? profileError : new Error(String(profileError)), {
          action: 'creator_profile_route_after_login_failed',
          metadata: { user_id: nextUser.id },
        });
      }
    }
    return resolvePostAuthDestination({
      user: nextUser,
      surface: currentSurface,
      returnTo,
      currentHost,
    });
  };

  const login = async (email: string, password: string) => {
    try {
      bumpAuthGeneration();
      nextAuthRequest();
      setError(null);
      const response = await authApi.login(email, password);
      setRealtimeAuthToken(response?.token);
      const nextUser: User | null = response.user || (await checkAuth({ force: true }));

      if (!nextUser) {
        throw new Error('Falha ao obter dados do usuario apos login.');
      }

      setUser(nextUser);
      currentUserRef.current = nextUser;
      latestAuthenticatedUserRef.current = nextUser;
      setAuthSessionHint();
      track('login_completed', { method: 'email' });
      return nextUser;
    } catch (loginError) {
      logError(loginError instanceof Error ? loginError : new Error(String(loginError)), {
        action: 'login_failed',
        metadata: { method: 'email' },
      });
      setError(getApiErrorMessage(loginError, 'Falha ao entrar. Verifique suas credenciais.'));
      throw loginError;
    }
  };

  const startSocialLogin = (provider: 'google_oauth2' | 'facebook' | 'linkedin') => {
    const authOrigin = getSocialAuthOrigin() || getApiOrigin();
    const returnOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const query = returnOrigin ? `?origin=${encodeURIComponent(returnOrigin)}` : '';
    window.location.href = `${authOrigin}/users/auth/${provider}${query}`;
  };

  const signInWithGoogle = async () => {
    startSocialLogin('google_oauth2');
  };

  const signInWithFacebook = async () => {
    startSocialLogin('facebook');
  };

  const signInWithLinkedIn = async () => {
    startSocialLogin('linkedin');
  };

  const logout = async () => {
    bumpAuthGeneration();
    nextAuthRequest();
    invalidateAuthRefresh();
    invalidateAnalyticsAvailability();
    track('Logout Performed');
    reset();
    await authApi.logout();
    clearAuthSessionHint();
    clearRealtimeAuthToken();
    setUser(null);
    setError(null);
    setLoading(false);
  };

  const refreshAuth = useCallback(
    async (options?: CheckAuthOptions): Promise<boolean> => {
      if (!hasPossibleAuthSession()) return false;
      const nextUser = await checkAuth(options);
      if (nextUser) return true;
      return !!latestAuthenticatedUserRef.current || !!currentUserRef.current;
    },
    [checkAuth]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        reviewerProfile,
        loading,
        error,
        isAuthenticated,
        login,
        getPostLoginDestination,
        logout,
        signInWithGoogle,
        signInWithFacebook,
        signInWithLinkedIn,
        forgotPassword: (email: string) => authApi.forgotPassword(email),
        resetPassword: (token: string, password: string, passwordConfirmation?: string) =>
          authApi.resetPassword(token, password, passwordConfirmation),
        resendConfirmation: (email: string) => authApi.resendConfirmation(email),
        refreshAuth,
        checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
