// Distance helpers for "Near me". Pure functions only, so they can be tested
// without the browser's geolocation or the map.

export interface LatLng {
	lat: number;
	lng: number;
}

const EARTH_RADIUS_KM = 6371;
const KM_PER_MILE = 1.609344;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in km (haversine). */
export function haversineKm(from: LatLng, to: LatLng): number {
	const dLat = toRad(to.lat - from.lat);
	const dLng = toRad(to.lng - from.lng);
	const a =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
	return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** "0.4 mi", "2.3 mi", "14 mi". Under a tenth of a mile reads "<0.1 mi". */
export function formatMiles(km: number): string {
	// Rounded first, so 9.97 mi reads "10 mi" rather than "10.0 mi".
	const miles = km / KM_PER_MILE;
	if (miles < 0.1) return '<0.1 mi';
	const tenths = Math.round(miles * 10) / 10;
	if (tenths < 10) return `${tenths.toFixed(1)} mi`;
	return `${Math.round(tenths)} mi`;
}

type Located = { lat?: number | string | null; lng?: number | string | null };

/** The gym's position, or null when it has none (the API sends lat/lng as strings at times). */
export function gymPosition(gym: Located): LatLng | null {
	if (gym.lat == null || gym.lng == null || gym.lat === '' || gym.lng === '') return null;
	const lat = Number(gym.lat);
	const lng = Number(gym.lng);
	return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/** Distance from `origin` to the gym in km, or null when the gym has no position. */
export function distanceToGymKm(origin: LatLng, gym: Located): number | null {
	const position = gymPosition(gym);
	return position ? haversineKm(origin, position) : null;
}

/**
 * Nearest first. Gyms without a position go last, in their original order.
 * Returns a new array; the input is left alone.
 */
export function sortByDistance<T extends Located>(gyms: T[], origin: LatLng): T[] {
	return gyms
		.map((gym, index) => ({ gym, index, km: distanceToGymKm(origin, gym) }))
		.sort((a, b) => {
			if (a.km === null || b.km === null) {
				if (a.km === b.km) return a.index - b.index;
				return a.km === null ? 1 : -1;
			}
			return a.km - b.km || a.index - b.index;
		})
		.map(({ gym }) => gym);
}
