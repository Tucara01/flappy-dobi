import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable experimental features for better Farcaster compatibility
  experimental: {
    // Reduce hydration mismatches
    optimizePackageImports: ['@farcaster/miniapp-sdk'],
  },
  
  // Webpack configuration for Farcaster SDK compatibility
  webpack: (config, { isServer, webpack }) => {
    // Handle Farcaster SDK properly on both server and client
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        crypto: false,
        stream: false,
        url: false,
        zlib: false,
        http: false,
        https: false,
        assert: false,
        os: false,
        path: false,
        buffer: false,
        process: false,
      };
      
      // Provide global variables for Farcaster SDK
      config.plugins.push(
        new webpack.ProvidePlugin({
          Buffer: ['buffer', 'Buffer'],
          process: 'process/browser',
        })
      );
    }
    
    return config;
  },
  
  // Optimize for Mini Apps
  transpilePackages: ['@farcaster/miniapp-sdk'],
  
  // Headers configuration for Farcaster compatibility
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'unsafe-none',
          },
        ],
      },
      {
        source: '/.well-known/farcaster.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/json',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600',
          },
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
    ];
  },
  
  // Serve static files from .well-known directory and manifest
  async rewrites() {
    return [
      {
        source: '/.well-known/farcaster.json',
        destination: '/api/well-known/farcaster',
      },
      {
        source: '/manifest.json',
        destination: '/api/manifest',
      },
    ];
  },
};

export default nextConfig;
