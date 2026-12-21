import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/proof", destination: "/how-it-works", permanent: true }];
  },
};

export default nextConfig;
