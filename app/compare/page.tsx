import type { Metadata } from 'next';
import { Suspense } from 'react';
import CompareClient from './CompareClient';

export const metadata: Metadata = {
	title: 'Compare gyms',
	description: 'Compare the equipment, day pass and opening details of up to three gyms side by side.',
	robots: { index: false }
};

export default function ComparePage() {
	return (
		<div className="flex min-h-full flex-col">
			<Suspense fallback={<p className="text-sub p-8 text-sm">Loading...</p>}>
				<CompareClient />
			</Suspense>
		</div>
	);
}
