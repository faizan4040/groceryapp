import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // lets a production build be tested locally without touching the dev server's .next folder
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    // Cloudinary images are resized by Cloudinary itself (see src/lib/imageLoader.ts)
    loader: "custom",
    loaderFile: "./src/lib/imageLoader.ts",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com", 
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com", 
      },
    ],
  },

  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;