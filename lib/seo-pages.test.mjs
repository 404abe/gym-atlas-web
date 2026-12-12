import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_GYMS_PER_PAGE, buildSeoIndex, pageKey, seoPath } from './seo-pages.ts';

const gym = (id, city, extra = {}) => ({ id, name: `Gym ${id}`, city, unique_machines: id, chain: null, ...extra });

const gyms = [gym(1, 'Aberdeen'), gym(2, 'Aberdeen '), gym(3, 'Aberdeen'), gym(4, 'Glasgow'), gym(5, null), gym(6, 'Édinburgh')];
const coverage = [
	{ exercise_id: 'a', name: 'Pendulum Squat', gym_ids: [1, 2, 4, 5] },
	{ exercise_id: 'b', name: 'Hack Squat (Machine)', gym_ids: [3] },
	{ exercise_id: 'c', name: 'Pendulum  Squat', gym_ids: [3, 1] },
	{ exercise_id: 'd', name: 'Leg Press', gym_ids: [999, 4] }
];

test('pages need the minimum number of gyms', () => {
	assert.equal(MIN_GYMS_PER_PAGE, 2);
	const { pages } = buildSeoIndex(gyms, coverage);
	assert.ok(pages.has(pageKey('aberdeen', 'pendulum-squat')));
	assert.equal(pages.has(pageKey('glasgow', 'pendulum-squat')), false);
	assert.equal(pages.has(pageKey('aberdeen', 'hack-squat-machine')), false);
	assert.equal(pages.has(pageKey('glasgow', 'leg-press')), false);
});

test('exercises that slugify the same merge without listing a gym twice', () => {
	const page = buildSeoIndex(gyms, coverage).pages.get('aberdeen/pendulum-squat');
	assert.deepEqual(page.gyms.map((g) => g.id).sort(), [1, 2, 3]);
});

test('gyms are ordered by machine count, then name', () => {
	const page = buildSeoIndex(gyms, coverage).pages.get('aberdeen/pendulum-squat');
	assert.deepEqual(page.gyms.map((g) => g.id), [3, 2, 1]);
});

test('gyms without a city and unknown gym ids are ignored', () => {
	const { pages, cities } = buildSeoIndex(gyms, coverage);
	for (const page of pages.values()) assert.ok(!page.gyms.some((g) => g.id === 5));
	assert.equal(cities.has(''), false);
});

test('city pages need two gyms and list their exercise pages', () => {
	const { cities } = buildSeoIndex(gyms, coverage);
	assert.equal(cities.has('glasgow'), false);
	assert.equal(cities.has('edinburgh'), false);
	const aberdeen = cities.get('aberdeen');
	assert.equal(aberdeen.gyms.length, 3);
	assert.deepEqual(aberdeen.exercises, [{ slug: 'pendulum-squat', name: 'Pendulum Squat', gymCount: 3 }]);
});

test('seoPath', () => {
	assert.equal(seoPath('aberdeen'), '/gyms-in/aberdeen');
	assert.equal(seoPath('aberdeen', 'pendulum-squat'), '/gyms-in/aberdeen/pendulum-squat');
});
