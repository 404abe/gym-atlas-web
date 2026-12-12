'use client';

import { Gym } from '@/types/gym';
import GymCard from './GymCard';
import { PanelLeftClose, Search, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { LatLng } from '@/lib/geo';
import { cn } from '@/lib/utils';
import NearestSortToggle from './NearestSortToggle';

const pillCls =
	'flex items-center bg-[var(--pill-bg)]  rounded-lg backdrop-blur pointer-events-auto';

export default function GymSidebar({
	gyms,
	selectedGym,
	onSelectGym,
	listOnly = false,
	gymSearch = '',
	onGymSearchChange,
	onCollapse,
	userLocation = null,
	sortNearest = false,
	onSortNearestChange
}: {
	gyms: Gym[];
	selectedGym: Gym | null;
	onSelectGym: (gym: Gym) => void;
	listOnly?: boolean;
	gymSearch?: string;
	onGymSearchChange?: (val: string) => void;
	onCollapse?: () => void;
	/** From Near me: shows each card's distance. */
	userLocation?: LatLng | null;
	sortNearest?: boolean;
	/** Only passed once Near me has a location; without it the sort option is hidden. */
	onSortNearestChange?: (value: boolean) => void;
}) {
	const scrollRef = useRef<HTMLDivElement>(null);

	// The sidebar shows the gyms passed in, in that order: the parent has already
	// applied the filters, the text search and the Near me sort.
	const displayGyms = gyms;

	useEffect(() => {
		if (!selectedGym) return;
		const idx = displayGyms.findIndex((g) => g.id === selectedGym.id);
		if (idx === -1) return;
		requestAnimationFrame(() => {
			scrollRef.current
				?.querySelector(`#gym-card-${selectedGym.id}`)
				?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		});
	}, [displayGyms, selectedGym]);

	return (
		<div id="GymSidebar" className="flex h-full flex-col">
			{!listOnly && (
				<div className="shrink-0 p-3 pb-0">
					<div className={cn(pillCls, 'mb-2 gap-2 px-3 py-1.5')}>
						<Search size={13} className="shrink-0 text-sub" />
						<input
							type="text"
							placeholder="Search gyms..."
							value={gymSearch}
							onChange={(e) => onGymSearchChange?.(e.target.value)}
							className="min-w-0 flex-1 bg-transparent text-xs text-main placeholder:text-sub outline-none"
						/>
						{gymSearch ? (
							<button onClick={() => onGymSearchChange?.('')} aria-label="Clear search">
								<X size={12} className="text-sub hover:text-main transition" />
							</button>
						) : (
							<span className="shrink-0 text-xs text-sub">{gyms.length} gyms</span>
						)}
						{onCollapse && (
							<button
								onClick={onCollapse}
								title="Collapse gym list"
								className="text-sub hover:text-main -mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition hover:bg-sub-alt"
							>
								<PanelLeftClose size={13} />
							</button>
						)}
					</div>
					{onSortNearestChange && (
						<NearestSortToggle
							className="mb-2"
							value={sortNearest}
							onChange={onSortNearestChange}
						/>
					)}
				</div>
			)}

			{/* Scrollable cards */}
			<div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto p-3 pt-0">
				<div className="space-y-1">
					{displayGyms.map((gym) => (
						<GymCard
							key={gym.id}
							gym={gym}
							selected={selectedGym?.id === gym.id}
							onClick={() => onSelectGym(gym)}
							userLocation={userLocation}
						/>
					))}
				</div>
			</div>
		</div>
	);
}
