'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { suggestGymOpeningHours } from '@/lib/api';
import { useToastContext } from '@/app/contexts/ToastContext';
import type { Gym } from '@/types/gym';
import {
	DAY_LABELS,
	validateWeek,
	weekFromOpeningHours,
	weekToPayload,
	type DayMode,
	type DayRow
} from '@/lib/gym-details-form';

const MODES: { value: DayMode; label: string }[] = [
	{ value: 'hours', label: 'Hours' },
	{ value: 'closed', label: 'Closed' },
	{ value: '24h', label: '24 hours' }
];

export default function OpeningHoursForm({
	gymId,
	current,
	onSubmitted,
	onClose
}: {
	gymId: number;
	current: Gym['opening_hours'] | null | undefined;
	onSubmitted: () => void;
	onClose: () => void;
}) {
	const { addToast } = useToastContext();
	const [rows, setRows] = useState<DayRow[]>(() => weekFromOpeningHours(current));
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	const update = (day: number, patch: Partial<DayRow>) =>
		setRows((prev) => prev.map((row) => (row.day === day ? { ...row, ...patch } : row)));

	const copyFirstToAll = () =>
		setRows((prev) => prev.map((row) => ({ ...prev[0], day: row.day })));

	const submit = async () => {
		const problem = validateWeek(rows);
		if (problem) {
			setError(problem);
			return;
		}
		setError(null);
		setSubmitting(true);
		try {
			await suggestGymOpeningHours(gymId, weekToPayload(rows));
			addToast('Thanks, submitted for review', 'success');
			onSubmitted();
		} catch (err) {
			console.error('Failed to submit opening hours:', err);
			setError(err instanceof Error ? err.message : 'Failed to submit');
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div className="bg-surface flex flex-col gap-3 rounded-2xl p-4">
			<div className="flex items-start justify-between gap-3">
				<div>
					<h2 className="text-main text-sm font-semibold">Suggest opening hours</h2>
					<p className="text-sub mt-0.5 text-xs">An admin checks these before they replace what is shown.</p>
				</div>
				<button onClick={copyFirstToAll} className="text-sub hover:text-main shrink-0 text-xs underline transition">
					Copy Monday to all
				</button>
			</div>

			<div className="flex flex-col gap-2">
				{rows.map((row) => (
					<div key={row.day} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
						<span className="text-main w-24 text-sm">{DAY_LABELS[row.day]}</span>
						<div className="bg-main/5 flex rounded-lg p-0.5">
							{MODES.map((mode) => (
								<button
									key={mode.value}
									type="button"
									onClick={() => update(row.day, { mode: mode.value })}
									className={`rounded-md px-2.5 py-1 text-xs transition ${
										row.mode === mode.value ? 'bg-main text-bg' : 'text-sub hover:text-main'
									}`}
								>
									{mode.label}
								</button>
							))}
						</div>
						{row.mode === 'hours' && (
							<div className="flex items-center gap-1.5">
								<input
									type="time"
									value={row.open}
									onChange={(e) => update(row.day, { open: e.target.value })}
									aria-label={`${DAY_LABELS[row.day]} opens`}
									className="bg-sub-alt text-main rounded-lg px-2 py-1 text-sm outline-none"
								/>
								<span className="text-sub text-xs">to</span>
								<input
									type="time"
									value={row.close}
									onChange={(e) => update(row.day, { close: e.target.value })}
									aria-label={`${DAY_LABELS[row.day]} closes`}
									className="bg-sub-alt text-main rounded-lg px-2 py-1 text-sm outline-none"
								/>
							</div>
						)}
					</div>
				))}
			</div>

			{error && <p className="text-xs text-red-400">{error}</p>}

			<div className="flex justify-end gap-2">
				<button
					onClick={onClose}
					className="border-border text-sub hover:text-main rounded-lg border px-4 py-1.5 text-sm transition"
				>
					Cancel
				</button>
				<button
					onClick={submit}
					disabled={submitting}
					className="bg-main text-bg flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium transition disabled:opacity-50"
				>
					{submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
					Submit for review
				</button>
			</div>
		</div>
	);
}
