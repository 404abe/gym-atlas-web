import { cache } from 'react';
import { fetchExerciseCoverage, fetchGyms } from './api';
import { buildSeoIndex, type SeoIndex } from './seo-pages';

const EMPTY: SeoIndex = { cities: new Map(), pages: new Map() };

/**
 * One fetch per request, shared by generateMetadata and the page. An API that is
 * down or still waking up gives an empty index rather than an error, so a build
 * never fails on it; the pages then render on demand and revalidate later.
 */
export const getSeoIndex = cache(async (): Promise<SeoIndex> => {
	try {
		const [gyms, coverage] = await Promise.all([fetchGyms(), fetchExerciseCoverage()]);
		return buildSeoIndex(gyms, coverage);
	} catch (err) {
		console.error('SEO INDEX ERROR:', err);
		return EMPTY;
	}
});
