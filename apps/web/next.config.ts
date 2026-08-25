import type { NextConfig } from "next";
const config: NextConfig = {
  eslint: { ignoreDuringBuilds: true },
  allowedDevOrigins: ["10.88.12.139", "127.0.0.1", "localhost"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_INTERNAL_URL ?? "http://localhost:3001"}/api/:path*`,
      },
    ];
  },
};
export default config;
