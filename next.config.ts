const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  // Increase API route timeout to 120 seconds
  serverRuntimeConfig: {
    maxDuration: 120,
  },
};

export default nextConfig;
