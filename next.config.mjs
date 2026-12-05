/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  experimental: {
    serverComponentsExternalPackages: ["@electric-sql/pglite", "pg", "bcryptjs"],
    optimizePackageImports: ["lucide-react", "date-fns"],
  },
};

export default nextConfig;
