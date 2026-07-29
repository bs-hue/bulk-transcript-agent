/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Thumbnails come from platform CDNs whose hostnames we do not control, so
  // they are rendered with plain <img> rather than next/image.
  images: { unoptimized: true },
};

export default nextConfig;
