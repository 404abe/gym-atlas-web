import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyPartOf, buildComparison, compareHref, differencesOnly, parseCompareIds, rowDiffers, sectionsFor } from './compare.ts';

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

test('bodyPartOf reads the body part from a machine name', () => {
	assert.equal(bodyPartOf('Plate Loaded 028 Standing Chest Press'), 'Chest');
	assert.equal(bodyPartOf('Plate Loaded 030 Shoulder Press'), 'Shoulders');
	assert.equal(bodyPartOf('Selectorized Lateral Raise'), 'Shoulders');
	assert.equal(bodyPartOf('Plate Loaded 116 Incline T-Bar Row'), 'Back');
	assert.equal(bodyPartOf('Lat Pulldown'), 'Back');
	assert.equal(bodyPartOf('Selectorized 350 Biceps Curl Machine'), 'Arms');
	assert.equal(bodyPartOf('Plate Loaded 244 Hacklift'), 'Legs');
	assert.equal(bodyPartOf('Plate Loaded 045 Pendulum Squat'), 'Legs');
	assert.equal(bodyPartOf('Seated Ab Crunch'), 'Core');
	assert.equal(bodyPartOf('Something Unheard Of'), 'Other');
});

test('bodyPartOf checks the specific rule first', () => {
	assert.equal(bodyPartOf('Seated Leg Curl'), 'Legs');
	assert.equal(bodyPartOf('Rear Delt Fly'), 'Shoulders');
	assert.equal(bodyPartOf('Pec Fly'), 'Chest');
	assert.equal(bodyPartOf('Chest Supported Row'), 'Back');
});

test('rows carry brand, body part and photo', () => {
	const [group] = buildComparison([
		[item(1, 'Gymleco', 'Shoulder Press')],
		[item(1, 'Gymleco', 'Shoulder Press', { image_url: 'https://example.com/a.png' })]
	]);
	assert.equal(group.rows[0].brand, 'Gymleco');
	assert.equal(group.rows[0].bodyPart, 'Shoulders');
	assert.equal(group.rows[0].imageUrl, 'https://example.com/a.png');
});

test('sectionsFor regroups by body part in a fixed order, or keeps brands', () => {
	const groups = buildComparison([
		[item(1, 'A', 'Leg Press'), item(2, 'B', 'Chest Press'), item(3, 'A', 'Lateral Raise'), item(4, 'A', 'Mystery')],
		[]
	]);
	assert.deepEqual(sectionsFor(groups, 'body').map((s) => s.title), ['Chest', 'Shoulders', 'Legs', 'Other']);
	assert.deepEqual(sectionsFor(groups, 'brand').map((s) => s.title), ['A', 'B']);
	assert.deepEqual(sectionsFor(differencesOnly(groups), 'body').map((s) => s.rows.length), [1, 1, 1, 1]);
});
