// Form helpers for suggesting day pass details and opening hours. Pure functions,
// so the markup stays thin and the rules are covered by lib/*.test.mjs.

import type { Gym } from '@/types/gym';

export type Tri = 'unknown' | 'yes' | 'no';

export interface PracticalForm {
	available: Tri;
	price: string;
	is247: Tri;
	url: string;
}

export interface PracticalPayload {
	day_pass_available?: boolean;
	day_pass_price_pence?: number;
	is_24_7?: boolean;
	day_pass_url?: string;
}

export const EMPTY_PRACTICAL_FORM: PracticalForm = { available: 'unknown', price: '', is247: 'unknown', url: '' };

const triToBool = (value: Tri): boolean | undefined => (value === 'yes' ? true : value === 'no' ? false : undefined);

/** "8", "8.5", "£8.50" to pence. Empty or malformed input is reported, never guessed. */
export function parsePoundsToPence(input: string): { pence: number | null; valid: boolean } {
	const cleaned = input.trim().replace(/^£/, '').trim();
	if (!cleaned) return { pence: null, valid: true };
	if (!/^\d{1,4}(\.\d{1,2})?$/.test(cleaned)) return { pence: null, valid: false };
	const pence = Math.round(parseFloat(cleaned) * 100);
	if (pence > 100000) return { pence: null, valid: false };
	return { pence, valid: true };
}

/** http or https only, no embedded credentials. */
export function isSafeUrl(value: string): boolean {
	try {
		const url = new URL(value.trim());
		return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password;
	} catch {
		return false;
	}
}

/**
 * Only what the contributor knows is sent. "Unknown" and empty fields are left out,
 * so nothing is ever recorded as false or 0 by accident.
 */
export function buildPracticalPayload(form: PracticalForm): { payload?: PracticalPayload; error?: string } {
	const payload: PracticalPayload = {};

	const available = triToBool(form.available);
	if (available !== undefined) payload.day_pass_available = available;

	const price = parsePoundsToPence(form.price);
	if (!price.valid) return { error: 'Enter the price in pounds, for example 8 or 8.50' };
	if (price.pence !== null) {
		if (available === false) return { error: 'A gym with no day pass cannot have a day pass price' };
		payload.day_pass_price_pence = price.pence;
	}

	const is247 = triToBool(form.is247);
	if (is247 !== undefined) payload.is_24_7 = is247;

	const url = form.url.trim();
	if (url) {
		if (!isSafeUrl(url)) return { error: 'The link must start with http:// or https://' };
		payload.day_pass_url = url;
	}

	if (Object.keys(payload).length === 0) return { error: 'Fill in at least one detail you know' };
	return { payload };
}

export type DayMode = 'hours' | 'closed' | '24h';

export interface DayRow {
	/** 0 is Sunday, matching Google Places and the API. */
	day: number;
	mode: DayMode;
	open: string;
	close: string;
}

/** Monday first, the way people read a week. */
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** Starts the form from the hours already on the gym, or a sensible default week. */
export function weekFromOpeningHours(hours: Gym['opening_hours'] | null | undefined): DayRow[] {
	const periods = hours?.periods ?? [];
	const is247 = periods.length === 1 && !periods[0].close && periods[0].open.day === 0;

	return DAY_ORDER.map((day) => {
		if (!periods.length) return { day, mode: 'hours', open: '06:00', close: '22:00' };
		if (is247) return { day, mode: '24h', open: '06:00', close: '22:00' };
		const period = periods.find((p) => p.open.day === day);
		if (!period) return { day, mode: 'closed', open: '06:00', close: '22:00' };
		if (!period.close) return { day, mode: '24h', open: '06:00', close: '22:00' };
		const overnight = period.close.day !== period.open.day;
		return {
			day,
			mode: 'hours',
			open: `${pad(period.open.hour)}:${pad(period.open.minute)}`,
			close: overnight ? '23:59' : `${pad(period.close.hour)}:${pad(period.close.minute)}`
		};
	});
}

const toMinutes = (value: string): number | null => {
	const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value);
	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

export function validateWeek(rows: DayRow[]): string | null {
	if (rows.every((r) => r.mode === 'closed')) return 'At least one day must be open';
	for (const row of rows) {
		if (row.mode !== 'hours') continue;
		const open = toMinutes(row.open);
		const close = toMinutes(row.close);
		const name = DAY_LABELS[row.day];
		if (open === null || close === null) return `${name} needs an opening and closing time`;
		if (close <= open) return `${name} must close after it opens (overnight hours are not supported yet)`;
	}
	return null;
}

export interface WeekPayload {
	days: ({ day: number; closed: true } | { day: number; open_24h: true } | { day: number; open: string; close: string })[];
}

export function weekToPayload(rows: DayRow[]): WeekPayload {
	return {
		days: rows.map((row) =>
			row.mode === 'closed'
				? { day: row.day, closed: true }
				: row.mode === '24h'
					? { day: row.day, open_24h: true }
					: { day: row.day, open: row.open, close: row.close }
		)
	};
}
