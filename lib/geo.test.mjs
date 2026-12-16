import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceToGymKm, formatMiles, gymPosition, haversineKm, sortByDistance } from './geo.ts';

const edinburgh = { lat: 55.9533, lng: -3.1883 };
const glasgow = { lat: 55.8642, lng: -4.2518 };

test('haversineKm: Edinburgh to Glasgow is about 67km, and symmetric', () => {
	const km = haversineKm(edinburgh, glasgow);
	assert.ok(km > 66 && km < 68, String(km));
	assert.equal(haversineKm(glasgow, edinburgh), km);
	assert.equal(haversineKm(edinburgh, edinburgh), 0);
});

test('formatMiles', () => {
	assert.equal(formatMiles(0.1), '<0.1 mi');
	assert.equal(formatMiles(3.7), '2.3 mi');
	assert.equal(formatMiles(16.09344 * 0.999), '10 mi');
	assert.equal(formatMiles(67), '42 mi');
});

test('gymPosition accepts numeric strings and rejects missing values', () => {
	assert.deepEqual(gymPosition({ lat: '55.9', lng: '-3.1' }), { lat: 55.9, lng: -3.1 });
	assert.deepEqual(gymPosition({ lat: 0, lng: 0 }), { lat: 0, lng: 0 });
	assert.equal(gymPosition({ lat: null, lng: 1 }), null);
	assert.equal(gymPosition({ lat: '', lng: '' }), null);
	assert.equal(gymPosition({ lat: 'x', lng: 1 }), null);
	assert.equal(distanceToGymKm(edinburgh, {}), null);
});

test('sortByDistance: nearest first, unlocated last in original order, input untouched', () => {
	const gyms = [
		{ id: 1, ...glasgow },
		{ id: 2 },
		{ id: 3, lat: 55.95, lng: -3.19 },
		{ id: 4, lat: null, lng: null },
		{ id: 5, lat: 56.462, lng: -2.9707 }
	];
	const sorted = sortByDistance(gyms, edinburgh);
	assert.deepEqual(
		sorted.map((g) => g.id),
		[3, 5, 1, 2, 4]
	);
	assert.deepEqual(
		gyms.map((g) => g.id),
		[1, 2, 3, 4, 5]
	);
});
