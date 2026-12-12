'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { fetchGymById, fetchGymEquipment } from '@/lib/api';
import {
	MIN_COMPARE,
	buildComparison,
	compareHref,
	differencesOnly,
	parseCompareIds
} from '@/lib/compare';
import { dayPassLabel, triStateLabel, verifiedAgo } from '@/lib/practical-info';
import type { Gym, GymEquipment } from '@/types/gym';

type Loaded = { gym: Gym; equipment: GymEquipment[] } | { error: true; id: number };

export default function CompareClient() {
	const router = useRouter();
	const params = useSearchParams();
	const idsKey = parseCompareIds(params.get('gyms')).join(',');
	const ids = useMemo(() => (idsKey ? idsKey.split(',').map(Number) : []), [idsKey]);
	const [loaded, setLoaded] = useState<{ key: string; data: Loaded[] } | null>(null);
	const [onlyDifferences, setOnlyDifferences] = useState(false);

	useEffect(() => {
		if (ids.length < MIN_COMPARE) return;
		let cancelled = false;
		Promise.all(
			ids.map(
				async (id): Promise<Loaded> => {
					try {
						const [gym, equipment] = await Promise.all([fetchGymById(id), fetchGymEquipment(id)]);
						return { gym, equipment };
					} catch {
						return { error: true, id };
					}
				}
			)
		).then((data) => {
			if (!cancelled) setLoaded({ key: idsKey, data });
		});
		return () => {
			cancelled = true;
		};
	}, [ids, idsKey]);

	if (ids.length < MIN_COMPARE) {
		return (
			<main className="mx-auto w-full max-w-2xl px-6 py-16">
				<h1 className="text-main text-2xl font-semibold">Compare gyms</h1>
				<p className="text-sub mt-3 text-[15px]">
					Pick two or three gyms with the Compare button on the map or a gym page, then open the
					comparison from the bar that appears.
				</p>
				<Link href="/map" className="text-main mt-5 inline-block text-sm underline underline-offset-2">
					Back to the map
				</Link>
			</main>
		);
	}

	if (!loaded || loaded.key !== idsKey) return <p className="text-sub p-8 text-sm">Loading...</p>;

	const found = loaded.data.filter((d): d is { gym: Gym; equipment: GymEquipment[] } => !('error' in d));
	const missing = loaded.data.length - found.length;
	if (found.length < MIN_COMPARE) {
		return (
			<main className="mx-auto w-full max-w-2xl px-6 py-16">
				<h1 className="text-main text-2xl font-semibold">Compare gyms</h1>
				<p className="text-sub mt-3 text-[15px]">Some of those gyms could not be loaded.</p>
			</main>
		);
	}

	const gyms = found.map((f) => f.gym);
	const groups = buildComparison(found.map((f) => f.equipment));
	const shown = onlyDifferences ? differencesOnly(groups) : groups;
	const cols = `minmax(11rem,1.4fr) repeat(${gyms.length}, minmax(8.5rem,1fr))`;

	const removeGym = (id: number) => {
		const next = gyms.map((g) => g.id).filter((g) => g !== id);
		router.replace(next.length >= MIN_COMPARE ? compareHref(next) : '/compare');
	};

	const facts: { label: string; value: (g: Gym) => string }[] = [
		{ label: 'Day pass', value: (g) => dayPassLabel(g) },
		{ label: '24/7', value: (g) => triStateLabel(g.is_24_7) },
		{ label: 'Chain', value: (g) => g.chain?.name ?? 'Independent' },
		{ label: 'Machines', value: (g) => String(g.unique_machines ?? 0) },
		{ label: 'Rating', value: (g) => (g.rating || g.avg_rating ? Number(g.rating ?? g.avg_rating).toFixed(1) : 'None yet') },
		{ label: 'Open now', value: (g) => (g.opening_hours ? (g.opening_hours.openNow ? 'Yes' : 'No') : 'Unknown') }
	];

	return (
		<main className="mx-auto w-full max-w-5xl px-4 py-10 md:px-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="text-main text-2xl font-semibold tracking-tight">Compare gyms</h1>
				<label className="text-sub flex items-center gap-2 text-sm">
					<input
						type="checkbox"
						checked={onlyDifferences}
						onChange={(e) => setOnlyDifferences(e.target.checked)}
					/>
					Differences only
				</label>
			</div>
			{missing > 0 && (
				<p className="text-sub mt-2 text-xs">{missing} gym could not be loaded and was left out.</p>
			)}

			<div className="border-border mt-6 overflow-x-auto rounded-xl border">
				<div className="grid min-w-max text-sm" style={{ gridTemplateColumns: cols }}>
					<div className="bg-bg border-border sticky left-0 z-10 border-b p-3" />
					{gyms.map((g) => (
						<div key={g.id} className="border-border flex items-start justify-between gap-2 border-b border-l p-3">
							<div className="min-w-0">
								<Link href={`/gyms/${g.id}`} className="text-main block truncate font-medium hover:underline">
									{g.name}
								</Link>
								<span className="text-sub text-xs">{g.city}</span>
							</div>
							<button
								type="button"
								onClick={() => removeGym(g.id)}
								aria-label={`Remove ${g.name}`}
								className="text-sub hover:text-main shrink-0"
							>
								<X className="h-3.5 w-3.5" />
							</button>
						</div>
					))}

					{facts.map((fact) => (
						<Fragment key={fact.label}>
							<div className="bg-bg text-sub border-border sticky left-0 z-10 border-b p-3 text-xs">
								{fact.label}
							</div>
							{gyms.map((g) => (
								<div key={g.id} className="text-main border-border border-b border-l p-3">
									{fact.value(g)}
									{fact.label === 'Day pass' && verifiedAgo(g.practical_info_verified_at) && (
										<span className="text-sub block text-[11px]">{verifiedAgo(g.practical_info_verified_at)}</span>
									)}
								</div>
							))}
						</Fragment>
					))}

					{shown.length === 0 && (
						<div className="text-sub col-span-full p-4 text-sm">
							{onlyDifferences ? 'These gyms list the same machines.' : 'No equipment recorded yet.'}
						</div>
					)}
					{shown.map((group) => (
						<Fragment key={group.brand}>
							<div className="bg-sub-alt text-main border-border col-span-full border-b px-3 py-2 text-xs font-semibold tracking-wide uppercase">
								{group.brand}
							</div>
							{group.rows.map((row) => (
								<Fragment key={row.equipmentId}>
									<div className="bg-bg text-main border-border sticky left-0 z-10 border-b p-3">
										{row.name}
									</div>
									{row.cells.map((cell, i) => (
										<div key={i} className="border-border border-b border-l p-3">
											{cell.state === 'present' ? (
												<span className="text-main">
													{cell.quantity > 1 ? `${cell.quantity} machines` : 'Yes'}
													{cell.unverified && (
														<span className="text-sub block text-[11px]">Chain standard, unverified</span>
													)}
												</span>
											) : (
												<span className="text-sub">Not listed</span>
											)}
										</div>
									))}
								</Fragment>
							))}
						</Fragment>
					))}
				</div>
			</div>
		</main>
	);
}
