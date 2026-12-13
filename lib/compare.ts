// Side-by-side gym comparison. Pure functions only, so the rules can be tested
// without React or the network.

import type { GymEquipment } from '@/types/gym';

export const MIN_COMPARE = 2;
export const MAX_COMPARE = 3;

/** "3,7,7,abc" -> [3, 7]. Positive whole numbers only, no repeats, at most MAX_COMPARE. */
export function parseCompareIds(raw: string | null | undefined): number[] {
	if (!raw) return [];
	const ids: number[] = [];
	for (const part of raw.split(',')) {
		if (!/^\d{1,9}$/.test(part.trim())) continue;
		const id = Number(part);
		if (id > 0 && !ids.includes(id)) ids.push(id);
		if (ids.length === MAX_COMPARE) break;
	}
	return ids;
}

export const serializeCompareIds = (ids: number[]): string => ids.join(',');

export const compareHref = (ids: number[]): string => `/compare?gyms=${serializeCompareIds(ids)}`;

export type CompareCell =
	| { state: 'present'; quantity: number; unverified: boolean }
	| { state: 'absent' };

export type BodyPart = 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core' | 'Other';

export const BODY_PART_ORDER: BodyPart[] = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Other'];

// First match wins, so more specific rules sit above broader ones: "leg curl" is
// legs before "curl" is arms, and "shoulder press" is shoulders before "press"
// is chest. Machine names are all we have on a gym's equipment list; there is no
// per-machine muscle field yet, so anything unmatched falls into "Other".
const BODY_PART_RULES: [BodyPart, RegExp][] = [
	['Legs', /\b(legs?|hamstrings?|quads?|calf|calves|glutes?|hips?|squat|hack|adductor|abductor|lunge)/],
	['Shoulders', /\b(shoulders?|lateral raise|rear delt|delts?|reverse fly|overhead|upright row)/],
	['Arms', /\b(triceps?|biceps?|curl|dip|preacher|forearm|pushdown)/],
	['Back', /\b(back|rows?|pulldown|pull-down|lats?|pullover|pull-?up|chin|shrug|t-bar)/],
	['Chest', /\b(chest|pecs?|pec deck|bench|fly|flye|incline press|decline press)/],
	['Core', /\b(abs?|abdominal|crunch|core|torso|obliques?|rotary)\b/]
];

export function bodyPartOf(name: string): BodyPart {
	const lower = name.toLowerCase();
	for (const [part, pattern] of BODY_PART_RULES) {
		if (pattern.test(lower)) return part;
	}
	return 'Other';
}

export interface CompareRow {
	equipmentId: number;
	name: string;
	brand: string;
	bodyPart: BodyPart;
	imageUrl: string | null;
	cells: CompareCell[];
}

export interface CompareGroup {
	brand: string;
	rows: CompareRow[];
}

export type GroupBy = 'body' | 'brand';

export interface CompareSection {
	title: string;
	rows: CompareRow[];
}

/** Brand sections as built, or the same rows regrouped by the body part they train. */
export function sectionsFor(groups: CompareGroup[], by: GroupBy): CompareSection[] {
	if (by === 'brand') return groups.map((g) => ({ title: g.brand, rows: g.rows }));
	const byPart = new Map<BodyPart, CompareRow[]>();
	for (const row of groups.flatMap((g) => g.rows)) {
		byPart.set(row.bodyPart, [...(byPart.get(row.bodyPart) ?? []), row]);
	}
	return BODY_PART_ORDER.filter((part) => byPart.has(part)).map((part) => ({
		title: part,
		rows: byPart.get(part)!.sort((a, b) => a.name.localeCompare(b.name))
	}));
}

/**
 * One row per machine seen at any of the gyms, grouped by brand. "Absent" means
 * the machine is not recorded for that gym, not that the gym certainly lacks it.
 * Items copied from a chain's standard kit count as present but unverified.
 */
export function buildComparison(lists: GymEquipment[][]): CompareGroup[] {
	const rows = new Map<number, { brand: string; row: CompareRow }>();
	lists.forEach((list, gymIndex) => {
		for (const item of list) {
			if (item.status && item.status !== 'approved') continue;
			let entry = rows.get(item.equipment_id);
			if (!entry) {
				const name = item.full_name || item.name;
				entry = {
					brand: item.brand?.trim() || 'Other',
					row: {
						equipmentId: item.equipment_id,
						name,
						brand: item.brand?.trim() || 'Other',
						bodyPart: bodyPartOf(item.name || name),
						imageUrl: item.image_url ?? null,
						cells: lists.map((): CompareCell => ({ state: 'absent' }))
					}
				};
				rows.set(item.equipment_id, entry);
			}
			if (!entry.row.imageUrl && item.image_url) entry.row.imageUrl = item.image_url;
			entry.row.cells[gymIndex] = {
				state: 'present',
				quantity: item.quantity,
				unverified: item.source === 'chain_template'
			};
		}
	});

	const groups = new Map<string, CompareRow[]>();
	for (const { brand, row } of rows.values()) {
		groups.set(brand, [...(groups.get(brand) ?? []), row]);
	}
	return [...groups.entries()]
		.map(([brand, groupRows]) => ({
			brand,
			rows: groupRows.sort((a, b) => a.name.localeCompare(b.name))
		}))
		.sort((a, b) => a.brand.localeCompare(b.brand));
}

/** True when the machine is at some of the gyms but not all of them. */
export const rowDiffers = (row: CompareRow): boolean =>
	row.cells.some((c) => c.state === 'present') && row.cells.some((c) => c.state === 'absent');

export function differencesOnly(groups: CompareGroup[]): CompareGroup[] {
	return groups
		.map((g) => ({ ...g, rows: g.rows.filter(rowDiffers) }))
		.filter((g) => g.rows.length > 0);
}
