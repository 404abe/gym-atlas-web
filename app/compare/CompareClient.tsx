'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import CompareSection, { type DisplayRow } from '@/components/compare/CompareSection';
import GymHero from '@/components/compare/GymHero';
import { fetchGymById, fetchGymEquipment } from '@/lib/api';
import {
	MAX_COMPARE,
	MIN_COMPARE,
	buildComparison,
	compareHref,
	differencesOnly,
	parseCompareIds,
	sectionsFor,
	type GroupBy
} from '@/lib/compare';
import { FACILITIES, facilityDetail } from '@/lib/gym-facilities';
import { dayPassLabel, triStateLabel, verifiedAgo } from '@/lib/practical-info';
import { cn } from '@/lib/utils';
import type { Gym, GymEquipment } from '@/types/gym';

type Loaded = { gym: Gym; equipment: GymEquipment[] } | { error: true; id: number };

const GROUP_OPTIONS: { value: GroupBy; label: string }[] = [
	{ value: 'body', label: 'Body part' },
	{ value: 'brand', label: 'Brand' }
];

const isUnrecorded = (text: string) => text === 'Unknown' || text === 'None listed' || text === 'None yet';

/** A text row built from one value per gym; hidden in "differences only" when every gym matches. */
function factRow(key: string, label: string, gyms: Gym[], value: (g: Gym) => string, note?: (g: Gym) => string | null): DisplayRow {
	return {
		key,
		label,
		cells: gyms.map((g) => {
			const text = value(g);
			return { text, note: note?.(g) ?? undefined, muted: isUnrecorded(text) };
		})
	};
}

const hasDifference = (row: DisplayRow) => new Set(row.cells.map((c) => c.text)).size > 1;

export default function CompareClient() {
	const router = useRouter();
	const params = useSearchParams();
	const idsKey = parseCompareIds(params.get('gyms')).join(',');
	const ids = useMemo(() => (idsKey ? idsKey.split(',').map(Number) : []), [idsKey]);
	const [loaded, setLoaded] = useState<{ key: string; data: Loaded[] } | null>(null);
	const [onlyDifferences, setOnlyDifferences] = useState(false);
	const [groupBy, setGroupBy] = useState<GroupBy>('body');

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
	const columns = gyms.length;
	const cols = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };

	const removeGym = (id: number) => {
		const next = gyms.map((g) => g.id).filter((g) => g !== id);
		router.replace(next.length >= MIN_COMPARE ? compareHref(next) : '/compare');
	};

	const overview: DisplayRow[] = [
		factRow('day-pass', 'Day pass', gyms, dayPassLabel, (g) => verifiedAgo(g.practical_info_verified_at)),
		factRow('24-7', 'Open 24/7', gyms, (g) => triStateLabel(g.is_24_7)),
		factRow('chain', 'Chain', gyms, (g) => g.chain?.name ?? 'Independent')
	];
	const freeWeights: DisplayRow[] = FACILITIES.map((f) =>
		factRow(f.key, f.label, gyms, (g) => facilityDetail(g, f.key))
	);

	const equipmentGroups = buildComparison(found.map((f) => f.equipment));
	const equipmentSections = sectionsFor(onlyDifferences ? differencesOnly(equipmentGroups) : equipmentGroups, groupBy).map(
		(s) => ({
			title: s.title,
			rows: s.rows.map(
				(row): DisplayRow => ({
					key: String(row.equipmentId),
					label: row.name,
					sub: groupBy === 'body' ? row.brand : row.bodyPart,
					photo: row.imageUrl,
					cells: row.cells.map((cell) =>
						cell.state === 'present'
							? {
									text: cell.quantity > 1 ? `${cell.quantity} machines` : 'Yes',
									note: cell.unverified ? 'Chain standard, unverified' : undefined
								}
							: { text: 'Not listed', muted: true }
					)
				})
			)
		})
	);

	const factSections = [
		{ title: 'Overview', rows: overview },
		{ title: 'Free weights', rows: freeWeights }
	].map((s) => ({ ...s, rows: onlyDifferences ? s.rows.filter(hasDifference) : s.rows }));
	const sections = [...factSections, ...equipmentSections].filter((s) => s.rows.length > 0);

	return (
		<main className="mx-auto w-full max-w-3xl px-5 pt-10 pb-16 md:px-6">
			<h1 className="text-main text-center text-4xl leading-[1.1] font-bold tracking-tight">Compare gyms</h1>
			<p className="mt-4 text-center text-[17px]">
				<Link href="/map" className="text-accent hover:underline">
					Browse all gyms &rsaquo;
				</Link>
			</p>
			{missing > 0 && <p className="text-sub mt-2 text-center text-xs">{missing} gym could not be loaded and was left out.</p>}

			<div className="bg-bg sticky top-0 z-20 mt-8 grid gap-4 py-2" style={cols}>
				{gyms.map((g) => (
					<div key={g.id} className="border-border flex min-h-11 min-w-0 items-center justify-between gap-2 border-b">
						<div className="min-w-0">
							<Link href={`/gyms/${g.id}`} className="text-main block truncate text-[17px] leading-6 font-semibold hover:underline">
								{g.name}
							</Link>
							{g.city && <span className="text-sub block truncate text-xs">{g.city}</span>}
						</div>
						<button
							type="button"
							onClick={() => removeGym(g.id)}
							aria-label={`Remove ${g.name}`}
							className="text-sub hover:text-main flex h-9 w-9 shrink-0 items-center justify-center"
						>
							<X className="h-4 w-4" />
						</button>
					</div>
				))}
			</div>

			<div className="mt-5 grid gap-4" style={cols}>
				{gyms.map((g) => (
					<GymHero key={g.id} gym={g} />
				))}
			</div>

			{gyms.length < MAX_COMPARE && (
				<p className="mt-6 text-center text-[17px]">
					<Link href="/map" className="text-accent hover:underline">
						+ Add a gym to compare
					</Link>
				</p>
			)}

			<div className="mt-8 flex flex-col gap-4">
				<div className="flex items-center justify-between gap-3">
					<span className="text-sub text-[15px]">Group equipment by</span>
					<div role="group" aria-label="Group equipment by" className="bg-sub-alt flex rounded-xl p-0.5">
						{GROUP_OPTIONS.map((o) => (
							<button
								key={o.value}
								type="button"
								aria-pressed={groupBy === o.value}
								onClick={() => setGroupBy(o.value)}
								className={cn(
									'text-main min-h-10 rounded-[10px] px-4 text-[15px]',
									groupBy === o.value ? 'bg-bg font-semibold shadow-sm' : 'font-medium'
								)}
							>
								{o.label}
							</button>
						))}
					</div>
				</div>
				<div className="flex items-center justify-between gap-3">
					<span id="differences-label" className="text-sub text-[15px]">
						Show differences only
					</span>
					<button
						type="button"
						role="switch"
						aria-checked={onlyDifferences}
						aria-labelledby="differences-label"
						onClick={() => setOnlyDifferences((v) => !v)}
						className={cn(
							'relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors motion-reduce:transition-none',
							onlyDifferences ? 'bg-accent' : 'bg-border'
						)}
					>
						<span
							className={cn(
								'bg-bg absolute top-0.5 h-[27px] w-[27px] rounded-full shadow transition-all motion-reduce:transition-none',
								onlyDifferences ? 'left-[22px]' : 'left-0.5'
							)}
						/>
					</button>
				</div>
			</div>

			{sections.length === 0 && (
				<p className="text-sub mt-8 text-center text-sm">
					{onlyDifferences ? 'These gyms list the same machines.' : 'No equipment recorded yet.'}
				</p>
			)}
			{sections.map((s) => (
				<CompareSection key={`${groupBy}-${s.title}`} title={s.title} rows={s.rows} columns={columns} />
			))}
		</main>
	);
}
