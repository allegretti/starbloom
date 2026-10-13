/**
 * Next.js Configuration for Node Garden
 * 
 * This file uses a plugin composition pattern to apply:
 * 1. next-pwa - Progressive Web App support (service worker)
 * 2. @next/bundle-analyzer - Bundle size analysis (ANALYZE=true)
 * 
 * Plugin order matters: PWA first, then bundle analyzer
 */

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',  // Enable with: ANALYZE=true yarn build
})

const withPWA = require('next-pwa')({
  dest: 'public',                           // Service worker output directory
  disable: true,                            // PWA disabled (stale sw.js caused precache 404 errors)
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  /**
   * Styled Components Compiler Support
   * 
   * Enables SSR for styled-components by extracting critical CSS during build.
   * Without this, styled-components would need runtime CSS injection.
   */
  compiler: {
    styledComponents: true,
  },

  /**
   * Experimental Features
   * 
   * Empty object - reserved for future experimental features.
   * Note: esmExternals was removed due to compatibility with three@0.149
   */
  experimental: {},

  /**
   * Page Extensions
   *
   * Normal pages use .tsx; API routes use .api.ts so `EXPORT=true` builds
   * (static export for the CLI bundle) can exclude them via ['tsx'] only —
   * `next export` does not support API routes.
   */
  pageExtensions: process.env.EXPORT === 'true' ? ['tsx'] : ['tsx', 'api.ts'],

  /**
   * Image Optimization
   * 
   * Empty - using default Next.js image optimization.
   * Configure domains, formats, sizes here for next/image.
   */
  images: {},

  /**
   * React Strict Mode
   * 
   * Enables additional development checks:
   * - Double-invokes effects to detect side effects
   * - Warns about deprecated APIs
   * - Detects unexpected side effects
   */
  reactStrictMode: true,

  /**
   * Custom Webpack Configuration
   * 
   * Adds loaders for:
   * 1. Audio files (ogg, mp3, wav, mpeg) → url-loader/file-loader
   * 2. Shader files (glsl, vs, fs, vert, frag) → raw-loader + glslify-loader
   */
  webpack(config, { isServer }) {
    // ------------------------------------------------------------
    // AUDIO FILE SUPPORT
    // ------------------------------------------------------------
    // Inline small audio files as base64, larger ones as separate files
    config.module.rules.push({
      test: /\.(ogg|mp3|wav|mpe?g)$/i,      // Match audio extensions
      exclude: config.exclude,               // Respect default exclusions
      use: [
        {
          loader: require.resolve('url-loader'),
          options: {
            limit: config.inlineImageLimit,   // Inline if under limit (default 8KB)
            fallback: require.resolve('file-loader'),  // Use file-loader for larger files
            publicPath: `${config.assetPrefix}/_next/static/images/`,  // Public URL path
            outputPath: `${isServer ? '../' : ''}static/images/`,     // Output directory
            name: '[name]-[hash].[ext]',      // Cache-busting filename
            esModule: config.esModule || false,  // CommonJS output for compatibility
          },
        },
      ],
    })

    // ------------------------------------------------------------
    // SHADER/GLSL SUPPORT
    // ------------------------------------------------------------
    // Process GLSL shader files for custom Three.js materials
    // raw-loader: imports file as string
    // glslify-loader: enables #import/require in GLSL
    config.module.rules.push({
      test: /\.(glsl|vs|fs|vert|frag)$/,    // Match shader extensions
      exclude: /node_modules/,              // Don't process node_modules
      use: ['raw-loader', 'glslify-loader'], // Chain: glslify → raw
    })

    return config
  },
}

/**
 * Internationalization (i18n) Configuration
 * 
 * Disabled when EXPORT=true (static export doesn't support i18n routes).
 * When enabled:
 * - /en/* → English locale
 * - /jp/* → Japanese locale
 * - Default: /en/*
 */
if (process.env.EXPORT !== 'true') {
  nextConfig.i18n = {
    locales: ['en', 'jp'],
    defaultLocale: 'en',
  }
}

/**
 * Keys to omit from final config
 * 
 * These are Next.js internal properties that shouldn't be merged
 * from plugin configurations to avoid conflicts.
 */
const KEYS_TO_OMIT = [
  'webpackDevMiddleware',  // Dev-only middleware
  'configOrigin',          // Config source tracking
  'target',                // Build target (server/serverless)
  'analyticsId',           // Vercel Analytics ID
  'webpack5',              // Webpack 5 flag (internal)
  'amp',                   // AMP configuration
  'assetPrefix',           // CDN asset prefix
]

/**
 * Plugin Composition Function
 * 
 * Next.js calls this function with (phase, { defaultConfig }).
 * 1. Start with defaultConfig
 * 2. Merge nextConfig
 * 3. Apply plugins in order: PWA → Bundle Analyzer
 * 4. Remove internal keys
 * 5. Return final config
 */
module.exports = (_phase, { defaultConfig }) => {
  // Plugin definitions: [plugin, pluginConfig]
  const plugins = [
    [withPWA],                                    // PWA first (generates SW)
    [withBundleAnalyzer, {}],                     // Analyzer second
  ]

  // Reduce: apply each plugin to accumulated config
  const wConfig = plugins.reduce((acc, [plugin, config]) => 
    plugin({ ...acc, ...config }), 
    {
      ...defaultConfig,   // Next.js defaults
      ...nextConfig,      // Our custom config
    }
  )

  // Filter out internal keys
  const finalConfig = {}
  Object.keys(wConfig).forEach((key) => {
    if (!KEYS_TO_OMIT.includes(key)) {
      finalConfig[key] = wConfig[key]
    }
  })

  return finalConfig
}