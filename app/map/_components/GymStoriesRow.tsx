'use client';
import { useEffect, useRef } from 'react';
import { Dumbbell } from 'lucide-react';
import Image from 'next/image';
import { Gym } from '@/types/gym';

/**
 * Horizontally-scrolling "stories" row of circular gym avatars.
 * Mobile-only — render inside a `md:hidden` region. Shows gyms in the order
 * given (the page sorts them nearest first when Near me is on) and scrolls the
 * selected gym into view.
 */
export default function GymStoriesRow({
	gyms,
	selectedGym,
	onSelectGym,
	className = ''
}: {
	gyms: Gym[];
	selectedGym: Gym | null;
	onSelectGym: (gym: Gym) => void;
	className?: string;
}) {
	const railRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!selectedGym || !railRef.current) return;
		const btn = railRef.current.querySelector(`[data-gym-id="${selectedGym.id}"]`);
		btn?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
	}, [selectedGym]);

	if (gyms.length === 0) return null;

	return (
		<div
			ref={railRef}
			className={`flex gap-2.5 overflow-x-auto px-3 pb-3 pt-1 ${className}`}
			style={{ scrollbarWidth: 'none' }}
		>
			{gyms.map((gym) => (
				<button
					key={gym.id}
					data-gym-id={gym.id}
					onClick={() => onSelectGym(gym)}
					className="flex shrink-0 flex-col items-center gap-1"
				>
					<div
						className={`relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-[2.5px] ${
							selectedGym?.id === gym.id ? 'border-main' : 'border-border'
						} bg-sub-alt`}
					>
						{gym.image_url ? (
							<Image src={gym.image_url} alt={gym.name} fill sizes="48px" className="object-cover" />
						) : (
							<Dumbbell size={18} className="text-sub" />
						)}
					</div>
					<span className="max-w-13 truncate text-[9px] leading-tight text-sub">{gym.name}</span>
				</button>
			))}
		</div>
	);
}
