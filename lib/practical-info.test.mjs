import test from 'node:test';
import assert from 'node:assert/strict';
import { dayPassLabel, formatPence, triStateLabel, verifiedAgo } from './practical-info.ts';

test('formatPence', () => {
	assert.equal(formatPence(800), '£8');
	assert.equal(formatPence(850), '£8.50');
	assert.equal(formatPence(0), '£0');
	assert.equal(formatPence(1999), '£19.99');
});

test('unknown stays unknown, never "free" or "no"', () => {
	assert.equal(dayPassLabel({}), 'Unknown');
	assert.equal(dayPassLabel({ day_pass_available: null, day_pass_price_pence: null }), 'Unknown');
	assert.equal(dayPassLabel({ day_pass_available: false }), 'No day pass');
	assert.equal(dayPassLabel({ day_pass_available: true }), 'Day pass available');
	assert.equal(dayPassLabel({ day_pass_available: true, day_pass_price_pence: 800 }), '£8 day pass');
	assert.equal(dayPassLabel({ day_pass_price_pence: 0 }), '£0 day pass');
});

test('triStateLabel', () => {
	assert.deepEqual([true, false, null, undefined].map(triStateLabel), ['Yes', 'No', 'Unknown', 'Unknown']);
});

test('verifiedAgo', () => {
	const now = new Date('2026-12-12T12:00:00Z');
	assert.equal(verifiedAgo(null, now), null);
	assert.equal(verifiedAgo('garbage', now), null);
	assert.equal(verifiedAgo('2026-12-12T01:00:00Z', now), 'Verified today');
	assert.equal(verifiedAgo('2026-12-11T01:00:00Z', now), 'Verified 1 day ago');
	assert.equal(verifiedAgo('2026-12-01T00:00:00Z', now), 'Verified 1 week ago');
	assert.equal(verifiedAgo('2026-11-14T00:00:00Z', now), 'Verified 4 weeks ago');
	assert.equal(verifiedAgo('2026-06-12T00:00:00Z', now), 'Verified 6 months ago');
});
