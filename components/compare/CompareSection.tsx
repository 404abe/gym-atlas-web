'use client';

import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { ChevronDown, ImageOff } from 'lucide-react';
import type { AlignedCell, AlignedLine } from '@/lib/compare';
import { cn } from '@/lib/utils';

export interface DisplayCell {
	text: string;
	/** Small line under the value, e.g. "Chain standard, unverified". */
	note?: string;
	/** Greyed out: nothing recorded rather than a real value. */
	muted?: boolean;
}

/** A fact compared across gyms, such as "Day pass". */
export interface DisplayRow {
	key: string;
	label: string;
	cells: DisplayCell[];
}

const gridCols = (columns: number) => ({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` });

/** A machine photo with its brand, series and name stacked beside it. */
function MachineCard({ item }: { item: NonNullable<AlignedCell> }) {
	const { row, cell } = item;
	const brand = row.brand === 'Other' ? '' : row.brand;
	return (
		<div className="flex min-w-0 flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:gap-4">
			<div className="relative h-20 w-20 shrink-0 sm:h-[104px] sm:w-[104px]">
				{row.imageUrl ? (
					<Image src={row.imageUrl} alt={row.name} fill sizes="104px" className="object-contain" />
				) : (
					<span className="text-sub flex h-full w-full items-center justify-center" aria-hidden="true">
						<ImageOff className="h-6 w-6" />
					</span>
				)}
			</div>
			<div className="text-main min-w-0 text-[15px] leading-5 sm:text-base sm:leading-[22px]">
				{brand && <div>{brand}</div>}
				{row.series && <div>{row.series}</div>}
				<div className="font-semibold">{row.model}</div>
				{cell.unverified && <div className="text-sub mt-1 text-xs">Chain standard, unverified</div>}
			</div>
		</div>
	);
}

function Collapsible({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
	const [open, setOpen] = useState(true);
	return (
		<section className="pt-8">
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen((o) => !o)}
				className="text-main flex min-h-11 w-full items-center justify-between gap-3 text-left"
			>
				<h2 className="text-2xl font-bold tracking-tight">{title}</h2>
				<span className="flex items-center gap-3">
					{aside && <span className="text-sub text-[13px]">{aside}</span>}
					<ChevronDown
						className={cn('text-sub h-5 w-5 transition-transform motion-reduce:transition-none', open && 'rotate-180')}
						aria-hidden="true"
					/>
				</span>
			</button>
			{open && children}
		</section>
	);
}

/** Facts such as "Day pass": each gym's value under the fact's name, in its own column. */
export function FactSection({ title, rows, columns }: { title: string; rows: DisplayRow[]; columns: number }) {
	return (
		<Collapsible title={title}>
			{rows.map((row) => (
				<div key={row.key} className="grid gap-x-8" style={gridCols(columns)}>
					{row.cells.map((cell, i) => (
						<div key={i} className="border-border min-w-0 border-b py-3">
							<div className="text-sub text-xs leading-4">{row.label}</div>
							<div className={cn('mt-0.5 text-[17px] leading-6 font-medium', cell.muted ? 'text-sub text-[15px] font-normal' : 'text-main')}>
								{cell.text}
							</div>
							{cell.note && <div className="text-sub text-[11px]">{cell.note}</div>}
						</div>
					))}
				</div>
			))}
		</Collapsible>
	);
}

/** Machines laid out per gym: shared ones side by side first, then each gym's own. */
export default function CompareSection({
	title,
	lines,
	counts,
	columns
}: {
	title: string;
	lines: AlignedLine[];
	counts: number[];
	columns: number;
}) {
	const aside = counts.map((n) => `${n} machine${n === 1 ? '' : 's'}`).join(' · ');
	return (
		<Collapsible title={title} aside={aside}>
			{lines.map((line) => (
				<div key={line.key} className="grid gap-x-8" style={gridCols(columns)}>
					{line.cells.map((item, i) => (
						<div key={i} className="border-border min-w-0 border-b">
							{item && <MachineCard item={item} />}
						</div>
					))}
				</div>
			))}
		</Collapsible>
	);
}
