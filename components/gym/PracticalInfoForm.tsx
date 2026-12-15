'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { suggestGymPracticalInfo } from '@/lib/api';
import { useToastContext } from '@/app/contexts/ToastContext';
import {
	EMPTY_PRACTICAL_FORM,
	buildPracticalPayload,
	type PracticalForm,
	type Tri
} from '@/lib/gym-details-form';

const TRI_OPTIONS: { value: Tri; label: string }[] = [
	{ value: 'unknown', label: "Don't know" },
	{ value: 'yes', label: 'Yes' },
	{ value: 'no', label: 'No' }
];

function TriField({ label, value, onChange }: { label: string; value: Tri; onChange: (v: Tri) => void }) {
	return (
		<div>
			<p className="text-sub mb-1 text-xs">{label}</p>
			<div className="bg-main/5 flex w-fit rounded-lg p-0.5">
				{TRI_OPTIONS.map((option) => (
					<button
						key={option.value}
						type="button"
						onClick={() => onChange(option.value)}
						className={`rounded-md px-3 py-1 text-xs transition ${
							value === option.value ? 'bg-main text-bg' : 'text-sub hover:text-main'
						}`}
					>
						{option.label}
					</button>
				))}
			</div>
		</div>
	);
}

export default function PracticalInfoForm({
	gymId,
	onSubmitted,
	onClose
}: {
	gymId: number;
	onSubmitted: () => void;
	onClose: () => void;
}) {
	const { addToast } = useToastContext();
	const [form, setForm] = useState<PracticalForm>(EMPTY_PRACTICAL_FORM);
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	const set = <K extends keyof PracticalForm>(key: K, value: PracticalForm[K]) =>
		setForm((prev) => ({ ...prev, [key]: value }));

	const submit = async () => {
		const { payload, error: problem } = buildPracticalPayload(form);
		if (!payload) {
			setError(problem ?? 'Check the details and try again');
			return;
		}
		setError(null);
		setSubmitting(true);
		try {
			await suggestGymPracticalInfo(gymId, payload);
			addToast('Thanks, submitted for review', 'success');
			onSubmitted();
		} catch (err) {
			console.error('Failed to submit gym details:', err);
			setError(err instanceof Error ? err.message : 'Failed to submit');
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div className="bg-surface flex flex-col gap-4 rounded-2xl p-4">
			<div>
				<h2 className="text-main text-sm font-semibold">Suggest day pass details</h2>
				<p className="text-sub mt-0.5 text-xs">
					Only fill in what you know. Anything you leave out stays as it is. An admin checks it before it shows.
				</p>
			</div>

			<TriField label="Day pass available?" value={form.available} onChange={(v) => set('available', v)} />

			<label className="block">
				<span className="text-sub mb-1 block text-xs">Day pass price (£). Type 0 if it is free.</span>
				<input
					inputMode="decimal"
					value={form.price}
					onChange={(e) => set('price', e.target.value)}
					disabled={form.available === 'no'}
					placeholder="e.g. 8.50"
					className="bg-sub-alt text-main w-32 rounded-lg px-3 py-2 text-sm outline-none disabled:opacity-40"
				/>
			</label>

			<TriField label="Open 24/7?" value={form.is247} onChange={(v) => set('is247', v)} />

			<label className="block">
				<span className="text-sub mb-1 block text-xs">Link to the day pass or join page</span>
				<input
					type="url"
					value={form.url}
					onChange={(e) => set('url', e.target.value)}
					placeholder="https://"
					spellCheck={false}
					className="bg-sub-alt text-main w-full rounded-lg px-3 py-2 text-sm outline-none"
				/>
			</label>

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
