/** @type {import('next').NextConfig} */
const nextConfig = {
  // The sandbox gateway sends requests with a different Host header,
  // so we must not restrict development origins.
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ["pdf-parse"],
  },
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
