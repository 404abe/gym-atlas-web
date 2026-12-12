'use client';

import { Link2 } from 'lucide-react';
import { useShareLink } from '@/hooks/useShareLink';
import { cn } from '@/lib/utils';

/** Copies a link to exactly this view: filters, camera and selected gym. */
export default function ShareMapButton({ className }: { className?: string }) {
	const share = useShareLink();

	return (
		<button
			type="button"
			onClick={() => void share()}
			aria-label="Copy link to this map view"
			title="Copy link to this view"
			className={cn(
				'border-border bg-bg text-sub hover:border-sub hover:text-main pointer-events-auto flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl border shadow-lg transition',
				className
			)}
		>
			<Link2 size={17} />
		</button>
	);
}
