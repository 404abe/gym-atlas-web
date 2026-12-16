'use client';

/**
 * Loader for every next/image on the site (see next.config.ts). Cloudinary does
 * the resizing and format negotiation, so nothing goes through /_next/image and
 * Vercel's Image Optimization quota. Anything not on Cloudinary (local assets,
 * Azure Blob, blob:/data: previews) is served as-is.
 */
export default function imageLoader({
	src,
	width,
	quality
}: {
	src: string;
	width: number;
	quality?: number;
}): string {
	const marker = '/image/upload/';
	if (!src.startsWith('https://res.cloudinary.com/') || !src.includes(marker)) return src;

	const params = ['f_auto', 'c_limit', `w_${width}`, `q_${quality ?? 'auto'}`].join(',');
	return src.replace(marker, `${marker}${params}/`);
}
