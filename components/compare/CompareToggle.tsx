'use client';

import { Check, Scale } from 'lucide-react';
import { useCompareSelection } from '@/hooks/useCompareSelection';
import { cn } from '@/lib/utils';

export default function CompareToggle({
	gym,
	className
}: {
	gym: { id: number; name: string };
	className?: string;
}) {
	const { has, full, toggle } = useCompareSelection();
	const selected = has(gym.id);
	const blocked = full && !selected;

	return (
		<button
			type="button"
			disabled={blocked}
			onClick={(e) => {
				e.stopPropagation();
				toggle({ id: gym.id, name: gym.name });
			}}
			aria-pressed={selected}
			title={blocked ? 'You can compare up to 3 gyms' : undefined}
			className={cn(
				'flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition',
				selected ? 'border-main text-main bg-sub-alt' : 'border-border text-sub hover:text-main',
				blocked && 'cursor-not-allowed opacity-40',
				className
			)}
		>
			{selected ? <Check className="h-2.5 w-2.5" /> : <Scale className="h-2.5 w-2.5" />}
			Compare
		</button>
	);
}
