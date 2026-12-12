import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import MarketingHeader from '@/components/layout/MarketingHeader';
import GymList from '@/components/seo/GymList';
import { SITE_URL } from '@/lib/config';
import { mapHref } from '@/lib/map-url';
import { getSeoIndex } from '@/lib/seo-data';
import { pageKey, seoPath } from '@/lib/seo-pages';

// Rebuilt in the background at most once an hour, so new gyms and machines show
// up without a deploy.
export const revalidate = 3600;

type Params = { city: string; exercise: string };

export async function generateStaticParams(): Promise<Params[]> {
	const { pages } = await getSeoIndex();
	return [...pages.values()].map((p) => ({ city: p.citySlug, exercise: p.exerciseSlug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
	const { city, exercise } = await params;
	const page = (await getSeoIndex()).pages.get(pageKey(city, exercise));
	if (!page) return { title: 'Not found', robots: { index: false } };
	const count = page.gyms.length;
	const title = `${page.exerciseName} in ${page.cityName}: ${count} gyms`;
	const description = `${count} gyms in ${page.cityName} with a ${page.exerciseName}, including ${page.gyms
		.slice(0, 3)
		.map((g) => g.name)
		.join(', ')}. Compare equipment on GymAtlas.`;
	const url = `${SITE_URL}${seoPath(city, exercise)}`;
	return {
		title,
		description,
		alternates: { canonical: url },
		openGraph: { title, description, url, type: 'website' }
	};
}

export default async function ExerciseInCityPage({ params }: { params: Promise<Params> }) {
	const { city, exercise } = await params;
	const index = await getSeoIndex();
	const page = index.pages.get(pageKey(city, exercise));
	if (!page) notFound();

	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'ItemList',
		name: `Gyms in ${page.cityName} with a ${page.exerciseName}`,
		numberOfItems: page.gyms.length,
		itemListElement: page.gyms.map((gym, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			url: `${SITE_URL}/gyms/${gym.id}`,
			name: gym.name
		}))
	};

	return (
		<div className="flex min-h-full flex-col">
			<MarketingHeader />
			<main className="mx-auto w-full max-w-2xl px-6 py-14 md:py-16">
				<nav className="text-sub text-xs">
					<Link href={seoPath(city)} className="hover:text-main underline underline-offset-2">
						Gyms in {page.cityName}
					</Link>
				</nav>
				<h1 className="text-main mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
					{page.exerciseName} in {page.cityName}
				</h1>
				<p className="text-sub mt-4 text-[15px] leading-relaxed">
					{page.gyms.length} gyms in {page.cityName} have a {page.exerciseName}. The list is built
					from what people who train there have recorded, most equipped first.
				</p>
				<Link
					href={mapHref({ eq: [exercise] })}
					className="border-border text-main hover:bg-sub-alt mt-5 inline-flex h-9 items-center rounded-full border px-4 text-sm transition"
				>
					See them on the map
				</Link>
				<GymList gyms={page.gyms} />
			</main>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
			/>
		</div>
	);
}
