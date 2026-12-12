import { API_URL } from './config';
import type { Gym } from '@/types/gym';

const SERVER_TIMEOUT_MS = 10_000;

/**
 * The public gym list for server rendering, fetched without a user so it is the
 * same for everyone and safe to cache.
 *
 * If the API is slow or asleep: during a build this returns an empty list (the
 * client then loads gyms as it always did, and the deploy does not fail on a
 * sleeping free-tier API). At runtime it throws instead, so Next keeps serving the
 * last good copy of the page rather than replacing it with an empty one.
 */
export async function fetchGymsForServer(): Promise<Gym[]> {
	try {
		const res = await fetch(`${API_URL}/gyms`, { signal: AbortSignal.timeout(SERVER_TIMEOUT_MS) });
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const body = (await res.json()) as { data?: Gym[] };
		if (!Array.isArray(body.data)) throw new Error('Unexpected gym list response');
		return body.data;
	} catch (err) {
		if (process.env.NEXT_PHASE === 'phase-production-build') {
			console.error('MAP GYM SNAPSHOT SKIPPED AT BUILD:', err);
			return [];
		}
		throw err;
	}
}
