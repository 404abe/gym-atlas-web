'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ChevronDown, ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DisplayCell {
	text: string;
	/** Small line under the value, e.g. "Chain standard, unverified". */
	note?: string;
	/** Greyed out: nothing recorded rather than a real value. */
	muted?: boolean;
}

export interface DisplayRow {
	key: string;
	label: string;
	/** Second line under a machine name: its brand or the body part it trains. */
	sub?: string;
	/** Set on machine rows only. An empty string still reserves the photo tile. */
	photo?: string | null;
	cells: DisplayCell[];
}

function MachinePhoto({ src, name }: { src: string | null | undefined; name: string }) {
	return (
		<div className="bg-sub-alt relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
			{src ? (
				<Image src={src} alt={name} fill sizes="56px" className="object-contain p-1" />
			) : (
				<span className="text-sub flex h-full w-full items-center justify-center" aria-hidden="true">
					<ImageOff className="h-5 w-5" />
				</span>
			)}
		</div>
	);
}

/** One collapsible block of comparison rows: a heading, then each row's label over a value per gym. */
export default function CompareSection({ title, rows, columns }: { title: string; rows: DisplayRow[]; columns: number }) {
	const [open, setOpen] = useState(true);
	const cols = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };

	return (
		<section className="pt-6">
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen((o) => !o)}
				className="text-main flex min-h-11 w-full items-center justify-between text-left"
			>
				<h2 className="text-2xl font-bold tracking-tight">{title}</h2>
				<ChevronDown
					className={cn('text-sub h-5 w-5 transition-transform motion-reduce:transition-none', open && 'rotate-180')}
					aria-hidden="true"
				/>
			</button>

			{open &&
				rows.map((row) => (
					<div key={row.key} className="pt-4">
						{row.photo !== undefined ? (
							<div className="flex items-center justify-center gap-3">
								<MachinePhoto src={row.photo} name={row.label} />
								<div className="min-w-0 text-left">
									<div className="text-main text-[15px] leading-5 font-semibold">{row.label}</div>
									{row.sub && <div className="text-sub text-[13px] leading-[18px]">{row.sub}</div>}
								</div>
							</div>
						) : (
							<div className="text-sub text-center text-[13px] leading-[18px]">{row.label}</div>
						)}
						<div className="mt-2 grid gap-4" style={cols}>
							{row.cells.map((cell, i) => (
								<div key={i} className="border-border min-w-0 border-b pb-3 text-center">
									<span className={cn('text-[17px] leading-6 font-medium', cell.muted ? 'text-sub text-[15px] font-normal' : 'text-main')}>
										{cell.text}
									</span>
									{cell.note && <span className="text-sub block text-[11px]">{cell.note}</span>}
								</div>
							))}
						</div>
					</div>
				))}
		</section>
	);
}
