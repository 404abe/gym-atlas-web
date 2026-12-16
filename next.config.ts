import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	allowedDevOrigins: ['192.168.1.6', '192.168.1.137', 'localhost', '127.0.0.1'],
	transpilePackages: ['react-map-gl', 'mapbox-gl'],
	images: {
		// Cloudinary resizes its own images; everything else is served as-is.
		// Keeps us off Vercel's Image Optimization quota.
		loader: 'custom',
		loaderFile: './lib/image-loader.ts'
	}
};

export default nextConfig;
