// City x machine landing pages, derived from the gym list and the API's exercise
// coverage. Pure functions only, so the rules for which pages exist can be tested
// without the network.

import { slugify } from './map-url.ts';

/** A page needs at least this many gyms to be worth indexing; below it, 404. */
export const MIN_GYMS_PER_PAGE = 2;

export interface SeoGym {
	id: number;
	name: string;
	city?: string | null;
	chain?: { name: string } | null;
	unique_machines: number;
	avg_rating?: number;
}

export interface ExerciseCoverage {
	exercise_id: string;
	name: string;
	gym_ids: number[];
}

export interface SeoExercisePage {
	citySlug: string;
	cityName: string;
	exerciseSlug: string;
	exerciseName: string;
	gyms: SeoGym[];
}

export interface SeoCityPage {
	slug: string;
	name: string;
	gyms: SeoGym[];
	exercises: { slug: string; name: string; gymCount: number }[];
}

export interface SeoIndex {
	cities: Map<string, SeoCityPage>;
	pages: Map<string, SeoExercisePage>;
}

export const pageKey = (citySlug: string, exerciseSlug: string) => `${citySlug}/${exerciseSlug}`;

export function buildSeoIndex(gyms: SeoGym[], coverage: ExerciseCoverage[]): SeoIndex {
	const gymsByCity = new Map<string, { name: string; gyms: SeoGym[] }>();
	const cityOfGym = new Map<number, string>();
	for (const gym of gyms) {
		const name = gym.city?.trim();
		const slug = name ? slugify(name) : '';
		if (!name || !slug) continue;
		const entry = gymsByCity.get(slug) ?? { name, gyms: [] };
		entry.gyms.push(gym);
		gymsByCity.set(slug, entry);
		cityOfGym.set(gym.id, slug);
	}

	const gymById = new Map(gyms.map((g) => [g.id, g]));
	const pages = new Map<string, SeoExercisePage>();
	for (const exercise of coverage) {
		const exSlug = slugify(exercise.name);
		if (!exSlug) continue;
		for (const gymId of exercise.gym_ids) {
			const citySlug = cityOfGym.get(gymId);
			const gym = gymById.get(gymId);
			if (!citySlug || !gym) continue;
			const key = pageKey(citySlug, exSlug);
			const page = pages.get(key) ?? {
				citySlug,
				cityName: gymsByCity.get(citySlug)!.name,
				exerciseSlug: exSlug,
				exerciseName: exercise.name,
				gyms: []
			};
			// Two exercises can slugify the same; never list a gym twice.
			if (!page.gyms.some((g) => g.id === gym.id)) page.gyms.push(gym);
			pages.set(key, page);
		}
	}
	for (const [key, page] of pages) {
		if (page.gyms.length < MIN_GYMS_PER_PAGE) pages.delete(key);
		else page.gyms.sort((a, b) => b.unique_machines - a.unique_machines || a.name.localeCompare(b.name));
	}

	const cities = new Map<string, SeoCityPage>();
	for (const [slug, { name, gyms: cityGyms }] of gymsByCity) {
		if (cityGyms.length < MIN_GYMS_PER_PAGE) continue;
		const exercises = [...pages.values()]
			.filter((p) => p.citySlug === slug)
			.map((p) => ({ slug: p.exerciseSlug, name: p.exerciseName, gymCount: p.gyms.length }))
			.sort((a, b) => b.gymCount - a.gymCount || a.name.localeCompare(b.name));
		cities.set(slug, { slug, name, gyms: cityGyms, exercises });
	}
	return { cities, pages };
}

export const seoPath = (citySlug: string, exerciseSlug?: string) =>
	exerciseSlug ? `/gyms-in/${citySlug}/${exerciseSlug}` : `/gyms-in/${citySlug}`;
