/* eslint-disable @typescript-eslint/no-require-imports -- Next.js config is CommonJS. */
/** @type {import('next').NextConfig} */
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const enableSwcMinify = process.env.NEXT_DISABLE_SWC_MINIFY !== 'true';
const isProduction = process.env.NODE_ENV === 'production';
const normalizeApiTarget = (value = '') => value.replace(/\/+$/, '').replace(/\/api\/v1$/i, '');
const apiProxyTarget = normalizeApiTarget(
  process.env.API_PROXY_TARGET ||
    process.env.API_URL_INTERNAL ||
    (isProduction
      ? process.env.NEXT_PUBLIC_API_URL?.startsWith('http')
        ? process.env.NEXT_PUBLIC_API_URL
        : 'http://ab0-backend:3001'
      : process.env.NEXT_PUBLIC_API_BASE_URL ||
        process.env.NEXT_PUBLIC_API_URL ||
        'http://localhost:3001')
);
const stableBuildId =
  process.env.GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || process.env.SOURCE_VERSION;
// Keep image optimization on by default. Only disable with explicit opt-out.
const enableImageOptimization = process.env.NEXT_DISABLE_IMAGE_OPTIMIZATION !== 'true';
const enableOptimizeCss = process.env.NEXT_DISABLE_OPTIMIZE_CSS !== 'true';

// Keep observability origins explicit. Do not replace these with wildcard sources.
const newRelicScriptOrigin = 'https://js-agent.newrelic.com';
const newRelicTelemetryOrigin = 'https://bam.nr-data.net';

const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  ...(stableBuildId ? { generateBuildId: async () => stableBuildId } : {}),

  swcMinify: enableSwcMinify,
  compress: true,
  compiler: {
    ...(isProduction ? { removeConsole: { exclude: ['error', 'warn'] } } : {}),
  },

  staticPageGenerationTimeout: 180,

  experimental: {
    ...(process.env.NEXT_DISABLE_WEBPACK_BUILD_WORKER !== 'true' ? { webpackBuildWorker: true } : {}),
    optimizeCss: enableOptimizeCss,
    serverActions: {
      bodySizeLimit: '2mb',
    },
    serverComponentsExternalPackages: [
      '@opentelemetry/instrumentation-http',
      'require-in-the-middle',
      'import-in-the-middle',
      // better-auth usa util.markAsUncloneable (Node ≥ 21 API).
      // Excluindo do bundle, o Next.js faz require() em runtime em vez de bundliar,
      // o que evita o crash durante `collectPageData` no build do Docker.
      'better-auth',
      'better-auth/next-js',
    ],
    optimizePackageImports:
      process.env.NEXT_DISABLE_OPTIMIZE_PACKAGE_IMPORTS === 'true'
        ? []
        : [
            'lucide-react',
            'date-fns',
            'recharts',
            'framer-motion',
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-select',
            '@radix-ui/react-popover',
            '@radix-ui/react-tooltip',
            '@radix-ui/react-tabs',
            '@radix-ui/react-checkbox',
            '@radix-ui/react-scroll-area',
            '@radix-ui/react-accordion',
            'cmdk',
          ],
  },

  // TASK-023: Enable TypeScript and ESLint checks
  eslint: {
    ignoreDuringBuilds: true,
    dirs: ['app', 'components', 'lib', 'utils', 'contexts', 'hooks'],
  },

  // ⚡ Performance Optimization for Dev Server
  onDemandEntries: {
    // Period (in ms) where the server will keep pages in the buffer
    maxInactiveAge: 25 * 1000,
    // Number of pages that should be kept simultaneously without being disposed
    pagesBufferLength: 4,
  },

  typescript: {
    ignoreBuildErrors: false,
  },

  async headers() {
    return [
      {
        source: '/',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, s-maxage=60, stale-while-revalidate=60',
          },
        ],
      },
      {
        source: '/_next/static/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/videos/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          // ❌ REMOVIDO: CORS headers (deixar o backend gerenciar)
          // O Rails/Rack::CORS já gerencia CORS corretamente
          // Next.js não deve adicionar CORS headers

          // ✅ Security headers que o frontend DEVE adicionar
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self)',
          },
          {
            // Helps debug deployment mismatches (e.g. Server Actions manifest)
            key: 'X-Release',
            value: process.env.GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || 'unknown',
          },
          {
            key: 'Content-Security-Policy',
            value:
              `default-src 'self' https://f.avaliasolar.com.br; script-src 'self' 'unsafe-eval' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://ssl.google-analytics.com https://us.i.posthog.com https://f.avaliasolar.com.br https://static.hotjar.com https://growth.avaliasolar.com.br ${newRelicScriptOrigin}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' blob: data: https: http: https://www.googletagmanager.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' ws: wss: https://viacep.com.br https://us.i.posthog.com https://f.avaliasolar.com.br https://growth.avaliasolar.com.br https://www.google-analytics.com https://www.google.com https://api.avaliasolar.com.br https://app.avaliasolar.com.br https://crm.avaliasolar.com.br https://www.googletagmanager.com ${newRelicTelemetryOrigin}${isProduction ? '' : ' http://localhost:3001 ws://localhost:3001'}; manifest-src 'self'; worker-src 'self' blob:; frame-src 'self' https://www.youtube.com https://player.vimeo.com https://www.openstreetmap.org; object-src 'none';`,
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },

  webpack: (config, { isServer }) => {
    if (process.env.NEXT_ENABLE_POLLING === 'true') {
      config.watchOptions = {
        poll: 1000,
        aggregateTimeout: 300,
      };
    }

    // Fix for OpenTelemetry/require-in-the-middle warnings
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        'require-in-the-middle': false,
        'import-in-the-middle': false,
        module: false,
        async_hooks: false,
        perf_hooks: false,
      };
    }

    return config;
  },

  basePath: '',
  assetPrefix: '',

  // TASK-024: Enable image optimization
  // P0 PERF FIX: AVIF primeiro (melhor compresso para ícones PNG 512x512, ~30% menor que WebP).
  // minimumCacheTTL: ícones estáticos do diretório 3D são imutáveis. 86400s = 24h.
  // Banners dinâmicos ainda expiram em 1h via runtime headers.
  images: {
    formats: ['image/avif', 'image/webp'], // AVIF primeiro — melhor compresso
    minimumCacheTTL: 60 * 60 * 24, // 24h para ícones estáticos (era 1h)
    deviceSizes: [320, 420, 640, 768, 1024, 1280, 1600, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384, 512, 600, 900], // 512 adicionado para ícones 3D
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'www.avaliasolar.com.br',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'api.avaliasolar.com.br',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'nyc3.digitaloceanspaces.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avalia-solar-assets.nyc3.digitaloceanspaces.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avalia-solar-assets.nyc3.cdn.digitaloceanspaces.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.nyc3.digitaloceanspaces.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.nyc3.cdn.digitaloceanspaces.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.digitaloceanspaces.com',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '3001',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: '127.0.0.1',
        port: '3001',
        pathname: '/**',
      },
    ],
    // Disable optimization only if needed (env override)
    unoptimized: !enableImageOptimization,

    // Domínios permitidos (legacy - usar remotePatterns acima)
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },

  trailingSlash: false,

  async rewrites() {
    const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';
    return {
      beforeFiles: [
        // Proxy reverso para PostHog — evita bloqueio por ad-blockers (Brave, uBlock, etc.)
        {
          source: '/ingest/static/:path*',
          destination: `${posthogHost}/static/:path*`,
        },
        {
          source: '/ingest/:path*',
          destination: `${posthogHost}/:path*`,
        },
        {
          source: '/@:slug',
          destination: '/creators/:slug/tree',
        },
      ],
      afterFiles: [
        {
          source: '/:key([a-zA-Z0-9-]{8,128})\\.txt',
          destination: '/api/seo/indexnow-key?key=:key',
        },
      ],
      fallback: [
        {
          source: '/api/v1/:path*',
          destination: `${apiProxyTarget}/api/v1/:path*`,
        },
        {
          source: '/graphql',
          destination: `${apiProxyTarget}/graphql`,
        },
        {
          source: '/cable',
          destination: `${apiProxyTarget}/cable`,
        },
        {
          source: '/users/auth/:path*',
          destination: `${apiProxyTarget}/users/auth/:path*`,
        },
        {
          source: '/rails/active_storage/:path*',
          destination: `${apiProxyTarget}/rails/active_storage/:path*`,
        },
      ],
    };
  },

  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'avaliasolar.com.br',
          },
        ],
        destination: 'https://www.avaliasolar.com.br/:path*',
        permanent: true,
      },
      {
        source: '/sales/contacts/:id',
        destination: '/dashboard/sales/people/:id',
        permanent: false,
      },
      {
        source: '/sales/accounts/:id',
        destination: '/dashboard/sales/accounts/:id',
        permanent: false,
      },
      {
        source: '/entrar',
        destination: '/login',
        permanent: true,
      },
      {
        source: '/advertise',
        destination: '/pricing',
        permanent: true,
      },
      {
        source: '/categories/:slug/reviews',
        destination: '/categories/:slug',
        permanent: true,
      },
      {
        source: '/categories/:slug/guides',
        destination: '/categories/:slug',
        permanent: true,
      },
      {
        source: '/categories/:slug/about',
        destination: '/categories/:slug',
        permanent: true,
      },
      {
        source: '/companies/:slug/reviews',
        destination: '/companies/:slug',
        permanent: true,
      },
      {
        source: '/blog/www.avaliasolar.com.br',
        destination: '/',
        permanent: true,
      },
      {
        source: '/quote-wizard',
        destination: '/companies',
        permanent: true,
      },
      {
        source: '/categories/energia-solar-rural-agronegocio',
        destination: '/categories/energia-solar-rural',
        permanent: true,
      },
      {
        source: '/categories/monitoramento-om',
        destination: '/categories/monitoramento-operacao-manutencao',
        permanent: true,
      },
      {
        source: '/categories/baterias-armazenamento-energia',
        destination: '/categories/baterias-armazenamento',
        permanent: true,
      },
      {
        source: '/categories/carport-solar-coberturas-solares',
        destination: '/categories/carport-solar',
        permanent: true,
      },
      {
        source: '/categories/inversores',
        destination: '/categories/inversores-solares',
        permanent: true,
      },
      {
        source: '/dashboard/overview',
        destination: '/dashboard',
        permanent: true,
      },
      {
        source: '/dashboard/company',
        destination: '/dashboard',
        permanent: true,
      },
      {
        source: '/produtos/:path*',
        destination: '/products/:path*',
        permanent: true,
      },
      {
        source: '/empresas/:path*',
        destination: '/companies/:path*',
        permanent: true,
      },
    ];
  },
};

// TASK-006: Sentry configuration for Next.js
// Export the config with Sentry wrapper for source maps

// Only enable Sentry if we have the required configuration
const hasSentryConfig =
  process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_ORG && process.env.SENTRY_PROJECT;
const enableSentry = process.env.NODE_ENV === 'production' && hasSentryConfig;

if (enableSentry) {
  const { withSentryConfig } = require('@sentry/nextjs');

  const sentryConfig = withSentryConfig(
    nextConfig,
    {
      // Sentry Webpack Plugin Options
      silent: true, // Suppresses all logs
      sourcemaps: {
        deleteSourcemapsAfterUpload: true,
      },

      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,

      // Automatically tree-shake Sentry logger statements to reduce bundle size
      disableLogger: true,

      // Hide source maps from generated client bundles
      hideSourceMaps: true,

      // Routes browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers
      tunnelRoute: '/monitoring',

      // Automatically annotate React components to show their full name in breadcrumbs and session replay
      autoInstrumentServerFunctions: true,
      autoInstrumentMiddleware: true,
    },
    {
      // Additional config options for the Sentry SDK
      silent: true,
      widenClientFileUpload: true,
      transpileClientSDK: false,
    }
  );
  module.exports = withBundleAnalyzer(sentryConfig);
} else {
  module.exports = withBundleAnalyzer(nextConfig);
}
