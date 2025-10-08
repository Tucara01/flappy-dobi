import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  env: {
    // Expose game configuration to the client
    NEXT_PUBLIC_WIN_THRESHOLD: process.env.WIN_THRESHOLD || '50',
    NEXT_PUBLIC_BET_AMOUNT: process.env.BET_AMOUNT || '3500',
  },
};

export default nextConfig;
