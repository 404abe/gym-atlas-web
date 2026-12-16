import test from 'node:test';
import assert from 'node:assert/strict';
import {
	EMPTY_PRACTICAL_FORM,
	buildPracticalPayload,
	isSafeUrl,
	parsePoundsToPence,
	validateWeek,
	weekFromOpeningHours,
	weekToPayload
} from './gym-details-form.ts';

test('parsePoundsToPence', () => {
	assert.deepEqual(parsePoundsToPence('8'), { pence: 800, valid: true });
	assert.deepEqual(parsePoundsToPence('£8.50'), { pence: 850, valid: true });
	assert.deepEqual(parsePoundsToPence('0'), { pence: 0, valid: true });
	assert.deepEqual(parsePoundsToPence(' 12.5 '), { pence: 1250, valid: true });
	assert.deepEqual(parsePoundsToPence(''), { pence: null, valid: true });
	for (const bad of ['abc', '-3', '8.555', '1000.01', '8,50', '£']) {
		assert.equal(parsePoundsToPence(bad).valid, bad === '£', bad);
	}
});

test('isSafeUrl accepts only plain http(s) links', () => {
	assert.equal(isSafeUrl('https://example.com/day-pass'), true);
	assert.equal(isSafeUrl(' http://example.com '), true);
	for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', 'example.com', '//example.com', 'https://user:pw@example.com', '']) {
		assert.equal(isSafeUrl(bad), false, bad);
	}
});

test('an untouched form sends nothing', () => {
	assert.ok(buildPracticalPayload(EMPTY_PRACTICAL_FORM).error);
});

test('only known fields are sent, so unknown is never recorded as no or 0', () => {
	assert.deepEqual(buildPracticalPayload({ ...EMPTY_PRACTICAL_FORM, price: '8' }).payload, { day_pass_price_pence: 800 });
	assert.deepEqual(buildPracticalPayload({ ...EMPTY_PRACTICAL_FORM, is247: 'no' }).payload, { is_24_7: false });
	assert.deepEqual(buildPracticalPayload({ ...EMPTY_PRACTICAL_FORM, available: 'yes', url: 'https://x.test/p' }).payload, {
		day_pass_available: true,
		day_pass_url: 'https://x.test/p'
	});
});

test('a free day pass has to be typed as 0', () => {
	assert.deepEqual(buildPracticalPayload({ ...EMPTY_PRACTICAL_FORM, available: 'yes', price: '0' }).payload, {
		day_pass_available: true,
		day_pass_price_pence: 0
	});
});

test('rejects a price with no day pass, a bad price and a bad link', () => {
	assert.ok(buildPracticalPayload({ ...EMPTY_PRACTICAL_FORM, available: 'no', price: '8' }).error);
	assert.ok(buildPracticalPayload({ ...EMPTY_PRACTICAL_FORM, price: 'eight' }).error);
	assert.ok(buildPracticalPayload({ ...EMPTY_PRACTICAL_FORM, url: 'javascript:alert(1)' }).error);
});

const places = (periods) => ({ openNow: true, periods });
const slot = (day, oh, om, ch, cm, closeDay = day) => ({
	open: { day, hour: oh, minute: om },
	close: { day: closeDay, hour: ch, minute: cm }
});

test('weekFromOpeningHours defaults to a full open week when nothing is known', () => {
	const rows = weekFromOpeningHours(undefined);
	assert.equal(rows.length, 7);
	assert.deepEqual(rows.map((r) => r.day), [1, 2, 3, 4, 5, 6, 0]);
	assert.ok(rows.every((r) => r.mode === 'hours' && r.open === '06:00' && r.close === '22:00'));
});

test('weekFromOpeningHours reads existing hours, closed days, 24h days and the 24/7 shape', () => {
	const rows = weekFromOpeningHours(
		places([slot(1, 5, 30, 23, 0), slot(2, 0, 0, 0, 0, 3), { open: { day: 3, hour: 0, minute: 0 } }])
	);
	assert.deepEqual(rows[0], { day: 1, mode: 'hours', open: '05:30', close: '23:00' });
	assert.equal(rows[1].close, '23:59');
	assert.equal(rows[2].mode, '24h');
	assert.equal(rows[3].mode, 'closed');
	const all24 = weekFromOpeningHours(places([{ open: { day: 0, hour: 0, minute: 0 } }]));
	assert.ok(all24.every((r) => r.mode === '24h'));
});

test('validateWeek', () => {
	const ok = weekFromOpeningHours(undefined);
	assert.equal(validateWeek(ok), null);
	assert.ok(validateWeek(ok.map((r) => ({ ...r, mode: 'closed' }))));
	assert.ok(validateWeek([{ ...ok[0], open: '22:00', close: '06:00' }, ...ok.slice(1)]));
	assert.ok(validateWeek([{ ...ok[0], open: '', close: '06:00' }, ...ok.slice(1)]));
});

test('weekToPayload matches the API shape', () => {
	const rows = weekFromOpeningHours(undefined);
	rows[1] = { ...rows[1], mode: 'closed' };
	rows[2] = { ...rows[2], mode: '24h' };
	const { days } = weekToPayload(rows);
	assert.equal(days.length, 7);
	assert.deepEqual(days[0], { day: 1, open: '06:00', close: '22:00' });
	assert.deepEqual(days[1], { day: 2, closed: true });
	assert.deepEqual(days[2], { day: 3, open_24h: true });
});
