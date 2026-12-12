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

export interface CompareRow {
	equipmentId: number;
	name: string;
	cells: CompareCell[];
}

export interface CompareGroup {
	brand: string;
	rows: CompareRow[];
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
				entry = {
					brand: item.brand?.trim() || 'Other',
					row: {
						equipmentId: item.equipment_id,
						name: item.full_name || item.name,
						cells: lists.map((): CompareCell => ({ state: 'absent' }))
					}
				};
				rows.set(item.equipment_id, entry);
			}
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
