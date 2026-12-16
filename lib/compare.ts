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
	/** Product line, e.g. "Nitro" or "Evo"; empty when the machine has none. */
	series: string;
	/** The machine's own name, without brand or series, e.g. "Vertical Chest". */
	model: string;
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
						series: item.series?.trim() ?? '',
						model: item.name?.trim() || name,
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

export type PresentCell = Extract<CompareCell, { state: 'present' }>;

/** One machine in one gym's column, or null for an empty spot. */
export type AlignedCell = { row: CompareRow; cell: PresentCell } | null;

export interface AlignedLine {
	key: string;
	/** Every gym has this machine. */
	shared: boolean;
	cells: AlignedCell[];
}

const presentCount = (row: CompareRow) => row.cells.filter((c) => c.state === 'present').length;

const lineOf = (rows: (CompareRow | null)[], shared: boolean): AlignedLine => ({
	key: rows.map((r) => r?.equipmentId ?? '-').join(':'),
	shared,
	cells: rows.map((row, i) => {
		const cell = row?.cells[i];
		return row && cell?.state === 'present' ? { row, cell } : null;
	})
});

/**
 * Lays one section's machines out as lines across the gyms' columns. Machines
 * every gym has come first, the same machine side by side. Machines some but not
 * all of three gyms have come next, still aligned, with a gap where one is missing.
 * Each gym's remaining machines then fill its own column from the top, machines
 * with the same name ("Shoulder Press") side by side first, so a shorter column
 * simply ends early. With onlyDifferences the shared lines are left out.
 */
export function alignRows(rows: CompareRow[], onlyDifferences = false): AlignedLine[] {
	if (rows.length === 0) return [];
	const gyms = rows[0].cells.length;
	const lines: AlignedLine[] = [];

	if (!onlyDifferences) {
		for (const row of rows) if (presentCount(row) === gyms) lines.push(lineOf(Array(gyms).fill(row), true));
	}
	for (const row of rows) {
		const n = presentCount(row);
		if (n > 1 && n < gyms) lines.push(lineOf(Array(gyms).fill(row), false));
	}

	const queues: CompareRow[][] = Array.from({ length: gyms }, (_, i) =>
		rows.filter((r) => presentCount(r) === 1 && r.cells[i].state === 'present')
	);
	const modelKey = (r: CompareRow) => r.model.toLowerCase();
	const models = [...new Set(queues.flat().map(modelKey))].sort();
	for (const model of models) {
		for (;;) {
			const picks = queues.map((q) => q.find((r) => modelKey(r) === model) ?? null);
			if (picks.filter(Boolean).length < 2) break;
			picks.forEach((r, i) => r && queues[i].splice(queues[i].indexOf(r), 1));
			lines.push(lineOf(picks, false));
		}
	}
	const longest = Math.max(...queues.map((q) => q.length));
	for (let i = 0; i < longest; i++) lines.push(lineOf(queues.map((q) => q[i] ?? null), false));
	return lines;
}

/** How many machines each gym has in a section, in column order. */
export const machineCounts = (rows: CompareRow[]): number[] =>
	rows.length === 0 ? [] : rows[0].cells.map((_, i) => rows.filter((r) => r.cells[i].state === 'present').length);
