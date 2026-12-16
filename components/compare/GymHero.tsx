import Image from 'next/image';
import Link from 'next/link';
import { Armchair, Dumbbell, ImageOff, Layers, Weight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { facilitiesFor, type FacilityKey } from '@/lib/gym-facilities';
import { cn } from '@/lib/utils';
import type { Gym } from '@/types/gym';

// Only areas with an icon get a chip; the rest show up as rows further down.
const ICONS: Partial<Record<FacilityKey, LucideIcon>> = {
	dumbbells: Dumbbell,
	squat_racks: Layers,
	benches: Armchair,
	platforms: Weight
};

export function ratingLabel(g: Gym): string {
	return g.rating || g.avg_rating ? `Rated ${Number(g.rating ?? g.avg_rating).toFixed(1)}` : 'No ratings yet';
}

/** Photo, free-weight chips and headline numbers for one gym: the top of its comparison column. */
export default function GymHero({ gym }: { gym: Gym }) {
	const chips = (facilitiesFor(gym) ?? []).filter((f) => ICONS[f.key]);
	const hasCount = chips.filter((c) => c.has).length;
	const open = gym.opening_hours ? (gym.opening_hours.openNow ? 'Open now' : 'Closed now') : 'Hours unknown';
	const machines = gym.unique_machines ?? 0;

	return (
		<div className="flex min-w-0 flex-col items-center text-center">
			<div className="bg-sub-alt relative aspect-[4/5] w-full overflow-hidden rounded-2xl">
				{gym.image_url ? (
					<Image
						src={gym.image_url}
						alt={`${gym.name}`}
						fill
						sizes="(min-width: 1105px) 320px, 33vw"
						className="object-cover"
					/>
				) : (
					<span className="text-sub flex h-full w-full flex-col items-center justify-center gap-2 text-xs">
						<ImageOff className="h-6 w-6" aria-hidden="true" />
						No photo yet
					</span>
				)}
			</div>

			{chips.length > 0 ? (
				<>
					<ul className="mt-5 flex max-w-36 flex-wrap justify-center gap-2">
						{chips.map((c) => {
							const Icon = ICONS[c.key]!;
							return (
								<li
									key={c.key}
									title={c.label}
									className={cn(
										'flex h-10 w-10 items-center justify-center rounded-full',
										c.has ? 'bg-main text-bg' : 'text-sub border-sub border border-dashed'
									)}
								>
									<Icon className="h-[22px] w-[22px]" aria-hidden="true" />
									<span className="sr-only">
										{c.label}: {c.has ? 'listed' : 'not listed'}
									</span>
								</li>
							);
						})}
					</ul>
					<p className="text-main mt-2.5 text-sm">
						{hasCount} of {chips.length} free-weight areas
					</p>
				</>
			) : (
				<p className="text-sub mt-5 text-sm">Free weights not listed</p>
			)}

			<Link href={`/gyms/${gym.id}`} className="text-accent mt-4 text-[17px] leading-6 hover:underline">
				View gym &rsaquo;
			</Link>

			<div className="border-border mt-6 w-full border-t pt-5">
				<div className={cn('text-xs font-semibold', open === 'Open now' ? 'text-success' : 'text-sub')}>{open}</div>
				<div className="text-main mt-1.5 text-2xl leading-[30px] font-bold tracking-tight">
					{machines} {machines === 1 ? 'machine' : 'machines'}
				</div>
				<div className="text-sub mt-1 text-sm">{ratingLabel(gym)}</div>
			</div>
		</div>
	);
}
