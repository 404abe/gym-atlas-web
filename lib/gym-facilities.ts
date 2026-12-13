// Free-weight areas a gym has, read from its free_weights record. Pure so it can
// be tested without React. A gym with no record is unknown, never "has none".
// Pools, saunas and posing rooms are not stored anywhere yet; when the API gains
// those fields, add them to FACILITIES and the compare page picks them up.

import type { Gym, GymFreeWeights } from '@/types/gym';

export type FacilityKey = 'dumbbells' | 'squat_racks' | 'benches' | 'platforms' | 'preacher';

export interface Facility {
	key: FacilityKey;
	label: string;
	has: (fw: GymFreeWeights) => boolean;
	/** What to show in a comparison row: a count or range, or null when there is none. */
	detail: (fw: GymFreeWeights) => string | null;
}

const count = (n: number): string | null => (n > 0 ? String(n) : null);

const kg = (n: number): string => `${Number.isInteger(n) ? n : n.toFixed(1)}`;

export const FACILITIES: Facility[] = [
	{
		key: 'dumbbells',
		label: 'Dumbbells',
		has: (fw) => fw.dumbbell_racks > 0 || fw.dumbbell_max_kg !== null,
		detail: (fw) => {
			if (fw.dumbbell_min_kg !== null && fw.dumbbell_max_kg !== null) {
				return `${kg(fw.dumbbell_min_kg)} to ${kg(fw.dumbbell_max_kg)} kg`;
			}
			if (fw.dumbbell_max_kg !== null) return `Up to ${kg(fw.dumbbell_max_kg)} kg`;
			return fw.dumbbell_racks > 0 ? 'Yes' : null;
		}
	},
	{
		key: 'squat_racks',
		label: 'Squat racks',
		has: (fw) => fw.squat_racks > 0,
		detail: (fw) => count(fw.squat_racks)
	},
	{
		key: 'benches',
		label: 'Benches',
		has: (fw) => fw.flat_benches > 0 || fw.incline_benches > 0,
		detail: (fw) => count(fw.flat_benches + fw.incline_benches)
	},
	{
		key: 'platforms',
		label: 'Lifting platforms',
		has: (fw) => fw.platforms > 0,
		detail: (fw) => count(fw.platforms)
	},
	{
		key: 'preacher',
		label: 'Preacher curl stations',
		has: (fw) => fw.preacher_curl_stations > 0,
		detail: (fw) => count(fw.preacher_curl_stations)
	}
];

export interface FacilityStatus {
	key: FacilityKey;
	label: string;
	has: boolean;
}

/** Null when the gym has no free-weights record, so the page can say "not listed". */
export function facilitiesFor(gym: Pick<Gym, 'free_weights'>): FacilityStatus[] | null {
	const fw = gym.free_weights;
	if (!fw) return null;
	return FACILITIES.map((f) => ({ key: f.key, label: f.label, has: f.has(fw) }));
}

/** One cell of the comparison table: a count, a range, or why there is nothing to show. */
export function facilityDetail(gym: Pick<Gym, 'free_weights'>, key: FacilityKey): string {
	const fw = gym.free_weights;
	if (!fw) return 'Unknown';
	const facility = FACILITIES.find((f) => f.key === key);
	return facility?.detail(fw) ?? 'None listed';
}
