// Day pass, 24/7 and "verified" wording. The API sends null for anything nobody
// has recorded, and that must read as "unknown", never as "no" or "free".

import type { Gym } from '@/types/gym';

type PracticalInfo = Pick<Gym, 'day_pass_available' | 'day_pass_price_pence' | 'is_24_7'>;

export function formatPence(pence: number): string {
	const pounds = pence / 100;
	return `£${Number.isInteger(pounds) ? pounds : pounds.toFixed(2)}`;
}

export function dayPassLabel(info: PracticalInfo): string {
	const { day_pass_available: available, day_pass_price_pence: price } = info;
	if (available === false) return 'No day pass';
	if (price !== null && price !== undefined) return `${formatPence(price)} day pass`;
	if (available === true) return 'Day pass available';
	return 'Unknown';
}

export function triStateLabel(value: boolean | null | undefined): string {
	if (value === true) return 'Yes';
	if (value === false) return 'No';
	return 'Unknown';
}

/** "Verified today", "Verified 3 weeks ago". Null when nothing has been verified. */
export function verifiedAgo(iso: string | null | undefined, now: Date = new Date()): string | null {
	if (!iso) return null;
	const then = new Date(iso).getTime();
	if (Number.isNaN(then)) return null;
	const days = Math.max(0, Math.floor((now.getTime() - then) / 86_400_000));
	if (days < 1) return 'Verified today';
	if (days < 7) return `Verified ${days} ${days === 1 ? 'day' : 'days'} ago`;
	if (days < 60) {
		const weeks = Math.floor(days / 7);
		return `Verified ${weeks} ${weeks === 1 ? 'week' : 'weeks'} ago`;
	}
	const months = Math.floor(days / 30);
	return `Verified ${months} months ago`;
}
