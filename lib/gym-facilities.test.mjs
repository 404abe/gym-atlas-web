import test from 'node:test';
import assert from 'node:assert/strict';
import { facilitiesFor, facilityDetail } from './gym-facilities.ts';

const fw = (extra = {}) => ({
	gym_id: 1, dumbbell_min_kg: null, dumbbell_max_kg: null, dumbbell_racks: 0, squat_racks: 0,
	flat_benches: 0, incline_benches: 0, platforms: 0, preacher_curl_stations: 0, verified: false, ...extra
});

test('a gym with no free-weights record is unknown, not empty', () => {
	assert.equal(facilitiesFor({ free_weights: null }), null);
	assert.equal(facilityDetail({ free_weights: null }, 'dumbbells'), 'Unknown');
});

test('facilities are read from the free-weights record', () => {
	const gym = { free_weights: fw({ dumbbell_min_kg: 2.5, dumbbell_max_kg: 50, squat_racks: 3, incline_benches: 2 }) };
	const status = Object.fromEntries(facilitiesFor(gym).map((f) => [f.key, f.has]));
	assert.deepEqual(status, { dumbbells: true, squat_racks: true, benches: true, platforms: false, preacher: false });
	assert.equal(facilityDetail(gym, 'dumbbells'), '2.5 to 50 kg');
	assert.equal(facilityDetail(gym, 'squat_racks'), '3');
	assert.equal(facilityDetail(gym, 'platforms'), 'None listed');
});
