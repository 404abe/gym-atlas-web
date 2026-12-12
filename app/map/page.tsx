import { fetchGymsForServer } from '@/lib/gyms-server';
import MapPageClient from './MapPageClient';

// A cached copy of the gym list is baked into the page and refreshed in the
// background every 5 minutes, so the map no longer waits on a sleeping API.
export const revalidate = 300;

export default async function Page() {
	const initialGyms = await fetchGymsForServer();
	return <MapPageClient initialGyms={initialGyms} />;
}
