'use client';

import { Navigation } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "Nearest first" switch for the gym list. Only rendered once Near me has a location. */
export default function NearestSortToggle({
	value,
	onChange,
	className
}: {
	value: boolean;
	onChange: (value: boolean) => void;
	className?: string;
}) {
	return (
		<button
			type="button"
			onClick={() => onChange(!value)}
			aria-pressed={value}
			className={cn(
				'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition',
				value
					? 'border-main/40 bg-main/10 text-main'
					: 'border-border text-sub hover:text-main',
				className
			)}
		>
			<Navigation size={10} className="shrink-0" />
			Nearest first
		</button>
	);
}
