import test from 'node:test';
import assert from 'node:assert/strict';
import { buildComparison, compareHref, differencesOnly, parseCompareIds, rowDiffers } from './compare.ts';

const item = (id, brand, name, extra = {}) => ({
	equipment_id: id, brand, series: '', name, full_name: `${brand} ${name}`, quantity: 1, ...extra
});

test('parseCompareIds keeps valid, unique ids, capped at 3', () => {
	assert.deepEqual(parseCompareIds('3,7,7,abc,-1,0,1.5,9,11'), [3, 7, 9]);
	assert.deepEqual(parseCompareIds(''), []);
	assert.deepEqual(parseCompareIds(null), []);
	assert.equal(compareHref([1, 2]), '/compare?gyms=1,2');
});

test('rows are built across gyms and grouped by brand', () => {
	const groups = buildComparison([
		[item(1, 'Hammer Strength', 'Iso Row'), item(2, 'Life Fitness', 'Leg Press')],
		[item(1, 'Hammer Strength', 'Iso Row', { quantity: 2 })]
	]);
	assert.deepEqual(groups.map((g) => g.brand), ['Hammer Strength', 'Life Fitness']);
	const iso = groups[0].rows[0];
	assert.deepEqual(iso.cells, [
		{ state: 'present', quantity: 1, unverified: false },
		{ state: 'present', quantity: 2, unverified: false }
	]);
	assert.deepEqual(groups[1].rows[0].cells[1], { state: 'absent' });
});

test('chain template items are present but unverified', () => {
	const [group] = buildComparison([[item(1, 'A', 'x', { source: 'chain_template' })], [item(1, 'A', 'x', { source: 'community' })]]);
	assert.equal(group.rows[0].cells[0].unverified, true);
	assert.equal(group.rows[0].cells[1].unverified, false);
});

test('pending items are ignored', () => {
	const groups = buildComparison([[item(1, 'A', 'x', { status: 'pending' })], []]);
	assert.deepEqual(groups, []);
});

test('differencesOnly keeps rows that are not at every gym', () => {
	const groups = buildComparison([
		[item(1, 'A', 'same'), item(2, 'A', 'only-first')],
		[item(1, 'A', 'same')]
	]);
	assert.equal(groups[0].rows.length, 2);
	const diff = differencesOnly(groups);
	assert.deepEqual(diff[0].rows.map((r) => r.equipmentId), [2]);
	assert.equal(rowDiffers(groups[0].rows.find((r) => r.equipmentId === 1)), false);
});

test('missing brand falls back to Other', () => {
	assert.equal(buildComparison([[item(1, '', 'x')], []])[0].brand, 'Other');
});
