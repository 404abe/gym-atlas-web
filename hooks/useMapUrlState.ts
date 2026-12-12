'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useGymFilter } from '@/app/contexts/GymFilterContext';
import { API_URL } from '@/lib/config';
import { fetchBrands, fetchMachineExercises, type Brand, type ChainWithCount } from '@/lib/api';
import type { ChainFilterState } from '@/lib/chain-filter';
import {
	brandFilterSpec,
	exerciseFilterSpec,
	machineFilterSpec,
	type FilterSpec
} from '@/lib/gym-filter';
import {
	filtersToUrl,
	hasFilterParams,
	parseMapUrl,
	resolveBrandSlugs,
	resolveEqSlugs,
	serialiseMapUrl,
	type LatLng,
	type MapUrlState
} from '@/lib/map-url';
import { readChainFilter } from '@/hooks/useChainFilter';
import type { Equipment, ExerciseRef } from '@/types/equipment';
import type { Gym } from '@/types/gym';

/** The camera and selection the page was opened with, from the URL. */
export interface InitialMapView {
	center: LatLng | null;
	zoom: number | null;
	gymId: number | null;
}

const asArray = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

/** Turns the link's eq/brand slugs into filters. Anything unknown, or any failed fetch, is skipped. */
async function filterSpecsFor(url: MapUrlState): Promise<FilterSpec[]> {
	const wantEq = url.eq.length > 0;
	const [equipment, exercises, brands] = await Promise.all([
		wantEq
			? fetch(`${API_URL}/equipment`)
					.then((res) => res.json())
					.then((data) => asArray<Equipment>(data?.data ?? data))
					.catch(() => [] as Equipment[])
			: [],
		wantEq
			? fetchMachineExercises()
					.then((data) => asArray<ExerciseRef>(data))
					.catch(() => [] as ExerciseRef[])
			: [],
		url.brands.length
			? fetchBrands()
					.then((data) => asArray<Brand>(data))
					.catch(() => [] as Brand[])
			: []
	]);
	return [
		...resolveEqSlugs(url.eq, equipment, exercises).map((match) =>
			match.kind === 'machine'
				? machineFilterSpec(match.machine)
				: exerciseFilterSpec(match.exercise, equipment, exercises)
		),
		...resolveBrandSlugs(url.brands, brands).map(brandFilterSpec)
	];
}

function hrefFor(state: MapUrlState): string {
	const query = serialiseMapUrl(state, window.location.search);
	return query ? `${window.location.pathname}?${query}` : window.location.pathname;
}

const currentHref = () => `${window.location.pathname}${window.location.search}`;

/**
 * Keeps /map's query string and the map's state in step (format: lib/map-url.ts).
 *
 * On load the URL is the source of truth: a link with filter params sets the
 * machine/exercise/brand filters and the chain filter, overriding the saved
 * chain choice for this visit (without overwriting it). From then on every
 * filter or selection change is written back with router.replace, so the URL is
 * always shareable and the back button isn't filled with filter steps.
 *
 * Camera moves are the exception: they come in on every pan, so onViewChange
 * writes ll/z with history.replaceState, which Next keeps in sync with its
 * router without a server round trip per pan.
 */
export function useMapUrlState({
	gyms,
	chains,
	chainState,
	hydrateChains,
	selectedGym,
	onSelectGym
}: {
	gyms: Gym[];
	chains: ChainWithCount[];
	chainState: ChainFilterState;
	hydrateChains: (state: ChainFilterState) => void;
	selectedGym: Gym | null;
	onSelectGym: (gym: Gym) => void;
}) {
	const router = useRouter();
	const { activeFilters, replaceFilters } = useGymFilter();

	// The URL as the page was opened. Only read on the client; nothing rendered on
	// the server depends on it (the map mounts after hydration).
	const [initial] = useState<MapUrlState | null>(() =>
		typeof window === 'undefined' ? null : parseMapUrl(window.location.search)
	);
	// Until the link's filters have been looked up, its eq/brand pass straight
	// through to the URL, so a slow catalogue fetch never strips them.
	const [filtersHydrated, setFiltersHydrated] = useState(
		() => !initial || !hasFilterParams(initial)
	);
	const gymHydrated = useRef(false);

	useEffect(() => {
		if (!initial || !hasFilterParams(initial)) return;
		hydrateChains({
			independentOnly: initial.independentOnly,
			hiddenChainSlugs: initial.hiddenChainSlugs
		});
		let cancelled = false;
		void filterSpecsFor(initial).then((specs) => {
			if (cancelled) return;
			replaceFilters(specs);
			setFiltersHydrated(true);
		});
		return () => {
			cancelled = true;
		};
		// Once, for the URL the page was opened with.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		if (gymHydrated.current || !initial?.gymId || gyms.length === 0) return;
		gymHydrated.current = true;
		const gym = gyms.find((g) => Number(g.id) === initial.gymId);
		if (gym) onSelectGym(gym);
	}, [gyms, initial, onSelectGym]);

	// Chains that no longer exist (or were never real) can't hide anything, but
	// they'd still count on the filter badge and ride along in shared links.
	useEffect(() => {
		if (chains.length === 0) return;
		const known = new Set(chains.map((chain) => chain.slug));
		const kept = chainState.hiddenChainSlugs.filter((slug) => known.has(slug));
		if (kept.length !== chainState.hiddenChainSlugs.length) {
			hydrateChains({ ...chainState, hiddenChainSlugs: kept });
		}
	}, [chains, chainState, hydrateChains]);

	useEffect(() => {
		if (!initial) return;
		const current = parseMapUrl(window.location.search);
		// Read from the store, not the render: on the first pass the hydration
		// above has already replaced the saved choice, but this render predates it.
		const chain = readChainFilter();
		const gymSettled = !initial.gymId || gymHydrated.current;
		const next = hrefFor({
			...(filtersHydrated
				? filtersToUrl(activeFilters)
				: { eq: initial.eq, brands: initial.brands }),
			independentOnly: chain.independentOnly,
			hiddenChainSlugs: chain.hiddenChainSlugs,
			center: current.center,
			zoom: current.zoom,
			gymId: gymSettled ? (selectedGym ? Number(selectedGym.id) : null) : initial.gymId
		});
		if (next !== currentHref()) router.replace(next, { scroll: false });
	}, [initial, filtersHydrated, activeFilters, chainState, selectedGym, gyms, router]);

	const onViewChange = useCallback((center: LatLng, zoom: number) => {
		const next = hrefFor({ ...parseMapUrl(window.location.search), center, zoom });
		if (next !== currentHref()) window.history.replaceState(null, '', next);
	}, []);

	const initialView: InitialMapView | null = initial
		? { center: initial.center, zoom: initial.zoom, gymId: initial.gymId }
		: null;

	return { initialView, onViewChange };
}
