import test from 'node:test';
import assert from 'node:assert/strict';
import {
	EMPTY_MAP_URL_STATE,
	exerciseSlug,
	filtersToUrl,
	hasFilterParams,
	mapHref,
	parseMapUrl,
	resolveBrandSlugs,
	resolveEqSlugs,
	serialiseMapUrl,
	slugify
} from './map-url.ts';

const full = {
	eq: ['leg-press', 'hammer-strength-iso-row'],
	brands: ['life-fitness'],
	independentOnly: true,
	hiddenChainSlugs: ['puregym', 'the-gym-group'],
	center: { lat: 55.9533, lng: -3.1883 },
	zoom: 12.5,
	gymId: 123
};

test('empty query parses to the empty state and serialises to nothing', () => {
	assert.deepEqual(parseMapUrl(''), EMPTY_MAP_URL_STATE);
	assert.equal(serialiseMapUrl(EMPTY_MAP_URL_STATE), '');
	assert.equal(mapHref(), '/map');
});

test('full state round-trips through serialise and parse', () => {
	const query = serialiseMapUrl(full);
	assert.equal(
		query,
		'eq=leg-press,hammer-strength-iso-row&brand=life-fitness&independent=1&hide=puregym,the-gym-group&ll=55.9533,-3.1883&z=12.5&gym=123'
	);
	assert.deepEqual(parseMapUrl(query), full);
	assert.equal(serialiseMapUrl(parseMapUrl(query)), query);
});

test('each param round-trips on its own', () => {
	const cases = [
		{ eq: ['t-bar-row'] },
		{ brands: ['cybex'] },
		{ independentOnly: true },
		{ hiddenChainSlugs: ['puregym'] },
		{ center: { lat: -33.8688, lng: 151.2093 } },
		{ zoom: 3 },
		{ gymId: 7 }
	];
	for (const partial of cases) {
		const state = { ...EMPTY_MAP_URL_STATE, ...partial };
		assert.deepEqual(parseMapUrl(serialiseMapUrl(state)), state);
	}
});

test('accepts a leading ? and a URLSearchParams', () => {
	assert.deepEqual(parseMapUrl('?gym=5').gymId, 5);
	assert.deepEqual(parseMapUrl(new URLSearchParams('eq=leg-press')).eq, ['leg-press']);
});

test('coordinates and zoom are rounded to keep links short', () => {
	const query = serialiseMapUrl({
		...EMPTY_MAP_URL_STATE,
		center: { lat: 55.953312345, lng: -3.188298765 },
		zoom: 11.987654
	});
	assert.equal(query, 'll=55.9533,-3.1883&z=11.99');
});

test('malformed slugs are dropped, the good ones kept, duplicates removed', () => {
	const state = parseMapUrl(
		'eq=leg-press,,Bad Slug,<script>,-lead,trail-,Leg-Press,t-bar-row&hide=puregym,%%%,puregym'
	);
	assert.deepEqual(state.eq, ['leg-press', 't-bar-row']);
	assert.deepEqual(state.hiddenChainSlugs, ['puregym']);
});

test('overlong slugs and lists are capped', () => {
	assert.deepEqual(parseMapUrl(`eq=${'a'.repeat(121)}`).eq, []);
	const many = Array.from({ length: 50 }, (_, i) => `s${i}`).join(',');
	assert.equal(parseMapUrl(`hide=${many}`).hiddenChainSlugs.length, 20);
});

test('independent is only on for exactly 1', () => {
	for (const value of ['0', 'true', 'yes', '', '11']) {
		assert.equal(parseMapUrl(`independent=${value}`).independentOnly, false, value);
	}
	assert.equal(parseMapUrl('independent=1').independentOnly, true);
});

test('bad centre, zoom and gym values are ignored without throwing', () => {
	const bad = [
		'll=55.9',
		'll=abc,def',
		'll=91,0',
		'll=0,181',
		'll=1,2,3',
		'll=0x10,1',
		'll=1e3,1',
		'z=-1',
		'z=23',
		'z=big',
		'z=',
		'gym=0',
		'gym=-4',
		'gym=12abc',
		'gym=1.5',
		'gym=99999999999999999999'
	];
	for (const query of bad) {
		const state = parseMapUrl(query);
		assert.equal(state.center, null, query);
		assert.equal(state.gymId, null, query);
		if (query.startsWith('z=')) assert.equal(state.zoom, null, query);
	}
	// One bad param doesn't take the good ones down with it.
	assert.deepEqual(parseMapUrl('ll=nope&z=10&gym=3&eq=leg-press'), {
		...EMPTY_MAP_URL_STATE,
		eq: ['leg-press'],
		zoom: 10,
		gymId: 3
	});
});

test('foreign params are preserved after ours, and stale ones of ours replaced', () => {
	const query = serialiseMapUrl(
		{ ...EMPTY_MAP_URL_STATE, eq: ['leg-press'] },
		'?utm_source=newsletter&eq=old&gym=4&ref=seo'
	);
	assert.equal(query, 'eq=leg-press&utm_source=newsletter&ref=seo');
});

test('hasFilterParams ignores camera and selection', () => {
	assert.equal(hasFilterParams(parseMapUrl('ll=1,2&z=4&gym=5')), false);
	assert.equal(hasFilterParams(parseMapUrl('eq=leg-press')), true);
	assert.equal(hasFilterParams(parseMapUrl('brand=cybex')), true);
	assert.equal(hasFilterParams(parseMapUrl('independent=1')), true);
	assert.equal(hasFilterParams(parseMapUrl('hide=puregym')), true);
	assert.equal(hasFilterParams(parseMapUrl('eq=%20%20')), false);
});

test('mapHref builds landing-page links', () => {
	assert.equal(
		mapHref({ eq: ['leg-press'], independentOnly: true, center: { lat: 57.1497, lng: -2.0943 }, zoom: 11 }),
		'/map?eq=leg-press&independent=1&ll=57.1497,-2.0943&z=11'
	);
});

test('slugify and exerciseSlug', () => {
	assert.equal(slugify('T-Bar Row (Chest Supported)'), 't-bar-row-chest-supported');
	assert.equal(slugify('  Pec Deck / Rear Delt  '), 'pec-deck-rear-delt');
	assert.equal(slugify('Café Curl'), 'cafe-curl');
	assert.equal(exerciseSlug({ name: 'Leg Press' }), 'leg-press');
});

const machines = [
	{ slug: 'hammer-strength-iso-row', name: 'Iso Row' },
	{ slug: 'cybex-leg-press', name: 'Leg Press' }
];
const exercises = [
	{ id: 'uuid-1', name: 'Leg Press' },
	{ id: 'uuid-2', name: 'T-Bar Row' }
];

test('filtersToUrl and resolveEqSlugs round-trip machines and exercises', () => {
	const filters = [
		{ kind: 'exercises', key: 'uuid-2', name: 'T-Bar Row' },
		{ kind: 'machines', key: 'cybex-leg-press', name: 'Cybex Leg Press' },
		{ kind: 'brands', key: '9', name: 'Life Fitness' }
	];
	const { eq, brands } = filtersToUrl(filters);
	assert.deepEqual(eq, ['t-bar-row', 'cybex-leg-press']);
	assert.deepEqual(brands, ['life-fitness']);

	const resolved = resolveEqSlugs(eq, machines, exercises);
	assert.deepEqual(resolved, [
		{ kind: 'exercise', exercise: exercises[1] },
		{ kind: 'machine', machine: machines[1] }
	]);
});

test('resolveEqSlugs drops unknown slugs and tolerates an empty catalogue', () => {
	assert.deepEqual(resolveEqSlugs(['nope', 'leg-press'], machines, exercises), [
		{ kind: 'exercise', exercise: exercises[0] }
	]);
	assert.deepEqual(resolveEqSlugs(['leg-press'], [], []), []);
});

test('resolveBrandSlugs matches the stored slug or the slugified name', () => {
	const brands = [
		{ id: 1, name: 'Life Fitness', slug: 'lifefitness' },
		{ id: 2, name: 'Cybex', slug: null }
	];
	assert.deepEqual(
		resolveBrandSlugs(['lifefitness', 'cybex', 'unknown', 'life-fitness'], brands).map((b) => b.id),
		[1, 2, 1]
	);
});
