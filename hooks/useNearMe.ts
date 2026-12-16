'use client';

import { useCallback, useState } from 'react';
import type { LatLng } from '@/lib/geo';

export type NearMeStatus = 'idle' | 'granted' | 'denied';

// GeolocationPositionError.PERMISSION_DENIED; the constant isn't on the event object.
const PERMISSION_DENIED = 1;

/**
 * "Near me" state, fed by the map's GeolocateControl. Nothing here asks for the
 * location: the browser prompt only appears when the user presses the control.
 *
 * Once a position comes in, the list can be sorted nearest first (on by default,
 * since pressing the control is asking for that). If permission is denied the
 * sort option disappears and nothing else changes.
 */
export function useNearMe() {
	const [location, setLocation] = useState<LatLng | null>(null);
	const [status, setStatus] = useState<NearMeStatus>('idle');
	const [sortPreferred, setSortPreferred] = useState(true);

	const onGeolocate = useCallback((position: { coords: GeolocationCoordinates }) => {
		setLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
		setStatus('granted');
	}, []);

	// Timeouts and "position unavailable" keep whatever we had; only a refusal
	// withdraws the feature.
	const onGeolocateError = useCallback((error: { code: number }) => {
		if (error.code !== PERMISSION_DENIED) return;
		setLocation(null);
		setStatus('denied');
	}, []);

	const canSort = status === 'granted' && location !== null;

	return {
		/** Last known position, or null before the user asks / after a refusal. */
		location,
		status,
		/** Whether to offer the "Nearest first" option at all. */
		canSort,
		/** Whether the list should currently be sorted by distance. */
		sortNearest: canSort && sortPreferred,
		setSortNearest: setSortPreferred,
		onGeolocate,
		onGeolocateError
	};
}
