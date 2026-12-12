'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import { useCompareSelection } from '@/hooks/useCompareSelection';
import { MIN_COMPARE, compareHref } from '@/lib/compare';
import { cn } from '@/lib/utils';

/** Floating bar listing the gyms picked for comparison. Renders nothing until one is picked. */
export default function CompareTray({ className }: { className?: string }) {
	const { items, remove, clear } = useCompareSelection();
	if (items.length === 0) return null;
	const ready = items.length >= MIN_COMPARE;

	return (
		<div
			className={cn(
				'border-border bg-bg pointer-events-auto fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-full border px-3 py-2 shadow-xl',
				className
			)}
		>
			<ul className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
				{items.map((item) => (
					<li
						key={item.id}
						className="bg-sub-alt text-main flex shrink-0 items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-xs"
					>
						<span className="max-w-32 truncate">{item.name}</span>
						<button
							type="button"
							onClick={() => remove(item.id)}
							aria-label={`Remove ${item.name} from comparison`}
							className="text-sub hover:text-main rounded-full p-0.5"
						>
							<X className="h-3 w-3" />
						</button>
					</li>
				))}
			</ul>
			{ready ? (
				<Link
					href={compareHref(items.map((i) => i.id))}
					className="bg-main text-bg shrink-0 rounded-full px-3 py-1 text-xs font-medium"
				>
					Compare {items.length}
				</Link>
			) : (
				<span className="text-sub shrink-0 text-xs">Pick one more</span>
			)}
			<button type="button" onClick={clear} className="text-sub hover:text-main shrink-0 text-xs">
				Clear
			</button>
		</div>
	);
}
