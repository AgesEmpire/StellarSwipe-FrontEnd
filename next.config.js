/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Split heavy third-party libraries (e.g. charting) into their own chunks
    // so they are only fetched when the component that uses them renders.
    optimizePackageImports: ['recharts', 'chart.js', 'react-chartjs-2'],
  },
  webpack(config, { isServer }) {
    if (!isServer) {
      // Ensure chart libraries are emitted as separate async chunks rather than
      // being bundled into the initial swap page payload.
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          ...(config.optimization && config.optimization.splitChunks),
          chunks: 'all',
          cacheGroups: {
            ...((config.optimization &&
              config.optimization.splitChunks &&
              config.optimization.splitChunks.cacheGroups) ||
              {}),
            charts: {
              test: /[\\/]node_modules[\\/](recharts|chart\.js|react-chartjs-2)[\\/]/,
              name: 'charts',
              chunks: 'async',
              priority: 20,
              enforce: true,
            },
          },
        },
      };
    }
    return config;
  },
};

module.exports = nextConfig;
