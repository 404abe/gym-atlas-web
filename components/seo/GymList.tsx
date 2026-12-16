import Link from 'next/link';
import type { SeoGym } from '@/lib/seo-pages';

export default function GymList({ gyms }: { gyms: SeoGym[] }) {
	return (
		<ul className="border-border divide-border mt-8 divide-y rounded-xl border">
			{gyms.map((gym) => (
				<li key={gym.id}>
					<Link
						href={`/gyms/${gym.id}`}
						className="hover:bg-sub-alt flex items-center justify-between gap-4 px-4 py-3.5 transition"
					>
						<span className="min-w-0">
							<span className="text-main block truncate text-[15px] font-medium">{gym.name}</span>
							<span className="text-sub block text-xs">
								{gym.chain ? gym.chain.name : 'Independent'}
							</span>
						</span>
						<span className="text-sub shrink-0 text-xs">
							{gym.unique_machines} {gym.unique_machines === 1 ? 'machine' : 'machines'}
						</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
