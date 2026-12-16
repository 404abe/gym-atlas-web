// Shareable map URLs: the /map query string <-> map state. Pure functions only,
// so the format can be tested without React, the router or the map, and so other
// pages (SEO landing pages, gym pages) can build links with mapHref().
//
//   eq=leg-press,hammer-strength-iso-row   machine slugs and/or exercise slugs
//   brand=life-fitness                     brand slugs
//   independent=1                          independent gyms only
//   hide=puregym,the-gym-group             chain slugs to hide
//   ll=55.9533,-3.1883                     map centre, lat,lng
//   z=12.5                                 map zoom
//   gym=123                                selected gym id
//
// Parsing never throws: a malformed value is dropped and the rest still apply.
// Whether a slug names a real machine, exercise, brand or chain is checked later,
// against the loaded catalogue; unknown ones are ignored there.

export interface LatLng {
	lat: number;
	lng: number;
}

export interface MapUrlState {
	/** Machine slugs and exercise slugs (see exerciseSlug), in selection order. */
	eq: string[];
	brands: string[];
	independentOnly: boolean;
	hiddenChainSlugs: string[];
	center: LatLng | null;
	zoom: number | null;
	gymId: number | null;
}

export const EMPTY_MAP_URL_STATE: MapUrlState = {
	eq: [],
	brands: [],
	independentOnly: false,
	hiddenChainSlugs: [],
	center: null,
	zoom: null,
	gymId: null
};

export const MAP_URL_KEYS = ['eq', 'brand', 'independent', 'hide', 'll', 'z', 'gym'] as const;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 120;
/** More than this many of one list is not a real link; the rest are dropped. */
const MAX_LIST = 20;
const MIN_ZOOM = 0;
const MAX_ZOOM = 22;

/** Lowercase, ASCII, hyphen-separated: "T-Bar Row (Chest Supported)" -> "t-bar-row-chest-supported". */
export function slugify(value: string): string {
	return value
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/**
 * Exercises have no slug column, so their URL token is derived from the name.
 * Machines use their own `slug`, which always carries the brand, so the two
 * don't collide in practice; machines are matched first if they ever do.
 */
export const exerciseSlug = (exercise: { name: string }): string => slugify(exercise.name);

function parseList(raw: string | null): string[] {
	if (!raw) return [];
	const seen = new Set<string>();
	for (const part of raw.split(',')) {
		const slug = part.trim().toLowerCase();
		if (slug.length > MAX_SLUG_LENGTH || !SLUG.test(slug)) continue;
		seen.add(slug);
		if (seen.size === MAX_LIST) break;
	}
	return [...seen];
}

// Number() would accept '', '0x1f' and '1e3'; only plain decimals belong in a link.
const DECIMAL = /^-?\d+(?:\.\d+)?$/;

function parseDecimal(raw: string | undefined | null): number | null {
	if (!raw) return null;
	const value = raw.trim();
	return DECIMAL.test(value) ? Number(value) : null;
}

function parseCenter(raw: string | null): LatLng | null {
	if (!raw) return null;
	const parts = raw.split(',');
	if (parts.length !== 2) return null;
	const lat = parseDecimal(parts[0]);
	const lng = parseDecimal(parts[1]);
	if (lat === null || lng === null) return null;
	if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
	return { lat, lng };
}

function parseZoom(raw: string | null): number | null {
	const zoom = parseDecimal(raw);
	return zoom !== null && zoom >= MIN_ZOOM && zoom <= MAX_ZOOM ? zoom : null;
}

function parseGymId(raw: string | null): number | null {
	if (!raw || !/^\d{1,15}$/.test(raw.trim())) return null;
	const id = Number(raw.trim());
	return id > 0 ? id : null;
}

export function parseMapUrl(search: string | URLSearchParams): MapUrlState {
	const params = typeof search === 'string' ? new URLSearchParams(search) : search;
	return {
		eq: parseList(params.get('eq')),
		brands: parseList(params.get('brand')),
		independentOnly: params.get('independent') === '1',
		hiddenChainSlugs: parseList(params.get('hide')),
		center: parseCenter(params.get('ll')),
		zoom: parseZoom(params.get('z')),
		gymId: parseGymId(params.get('gym'))
	};
}

/**
 * True when the link describes a filter. Such a link sets the whole filter,
 * chain filter included, so the recipient sees what the sender saw instead of
 * the link's filters stacked on top of their own saved chain choices.
 */
export function hasFilterParams(state: MapUrlState): boolean {
	return (
		state.eq.length > 0 ||
		state.brands.length > 0 ||
		state.independentOnly ||
		state.hiddenChainSlugs.length > 0
	);
}

// ~11m of latitude: plenty for a map centre and keeps the link short.
const roundCoord = (value: number) => Number(value.toFixed(4));
const roundZoom = (value: number) => Number(value.toFixed(2));

// Our values are only slugs, digits, '.', '-' and ','. Commas are left readable.
const encode = (value: string) => encodeURIComponent(value).replace(/%2C/gi, ',');

/**
 * The query string for `state`, without the leading '?', or '' when there is
 * nothing to say. Params that aren't ours in `preserve` (utm tags and the like)
 * are kept, after ours.
 */
export function serialiseMapUrl(state: MapUrlState, preserve = ''): string {
	const pairs: [string, string][] = [];
	if (state.eq.length) pairs.push(['eq', state.eq.join(',')]);
	if (state.brands.length) pairs.push(['brand', state.brands.join(',')]);
	if (state.independentOnly) pairs.push(['independent', '1']);
	if (state.hiddenChainSlugs.length) pairs.push(['hide', state.hiddenChainSlugs.join(',')]);
	if (state.center) {
		pairs.push(['ll', `${roundCoord(state.center.lat)},${roundCoord(state.center.lng)}`]);
	}
	if (state.zoom !== null) pairs.push(['z', String(roundZoom(state.zoom))]);
	if (state.gymId !== null) pairs.push(['gym', String(state.gymId)]);

	const ours = pairs.map(([key, value]) => `${key}=${encode(value)}`);
	const others = new URLSearchParams(preserve);
	for (const key of MAP_URL_KEYS) others.delete(key);
	const rest = others.toString();
	return [...ours, ...(rest ? [rest] : [])].join('&');
}

/** A link to the map, e.g. mapHref({ eq: ['leg-press'], independentOnly: true }). */
export function mapHref(state: Partial<MapUrlState> = {}): string {
	const query = serialiseMapUrl({ ...EMPTY_MAP_URL_STATE, ...state });
	return query ? `/map?${query}` : '/map';
}

type UrlFilter = { kind: 'exercises' | 'machines' | 'brands'; key: string; name: string };

/** The eq/brand tokens for the active map filters, in selection order. */
export function filtersToUrl(filters: UrlFilter[]): Pick<MapUrlState, 'eq' | 'brands'> {
	const eq: string[] = [];
	const brands: string[] = [];
	for (const filter of filters) {
		if (filter.kind === 'machines') eq.push(filter.key);
		else if (filter.kind === 'exercises') eq.push(exerciseSlug(filter));
		else brands.push(slugify(filter.name));
	}
	return { eq: [...new Set(eq)], brands: [...new Set(brands)] };
}

export type ResolvedEq<M, E> = { kind: 'machine'; machine: M } | { kind: 'exercise'; exercise: E };

/** Matches eq tokens to the catalogue: machine slug first, then exercise slug. Unknown tokens are dropped. */
export function resolveEqSlugs<M extends { slug: string }, E extends { name: string }>(
	slugs: string[],
	machines: M[],
	exercises: E[]
): ResolvedEq<M, E>[] {
	const bySlug = new Map(machines.map((machine) => [machine.slug, machine]));
	const byExercise = new Map<string, E>();
	for (const exercise of exercises) {
		const slug = exerciseSlug(exercise);
		if (!byExercise.has(slug)) byExercise.set(slug, exercise);
	}
	const resolved: ResolvedEq<M, E>[] = [];
	for (const slug of slugs) {
		const machine = bySlug.get(slug);
		if (machine) {
			resolved.push({ kind: 'machine', machine });
			continue;
		}
		const exercise = byExercise.get(slug);
		if (exercise) resolved.push({ kind: 'exercise', exercise });
	}
	return resolved;
}

/** Matches brand tokens by stored slug, or by slugified name. Unknown tokens are dropped. */
export function resolveBrandSlugs<B extends { slug?: string | null; name: string }>(
	slugs: string[],
	brands: B[]
): B[] {
	return slugs
		.map((slug) => brands.find((brand) => brand.slug === slug || slugify(brand.name) === slug))
		.filter((brand): brand is B => Boolean(brand));
}
