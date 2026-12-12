import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import MarketingHeader from '@/components/layout/MarketingHeader';
import GymList from '@/components/seo/GymList';
import { SITE_URL } from '@/lib/config';
import { getSeoIndex } from '@/lib/seo-data';
import { seoPath } from '@/lib/seo-pages';

export const revalidate = 3600;

type Params = { city: string };

export async function generateStaticParams(): Promise<Params[]> {
	const { cities } = await getSeoIndex();
	return [...cities.keys()].map((city) => ({ city }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
	const { city } = await params;
	const page = (await getSeoIndex()).cities.get(city);
	if (!page) return { title: 'Not found', robots: { index: false } };
	const title = `Gyms in ${page.name} by equipment`;
	const description = `${page.gyms.length} gyms in ${page.name}. Find the ones with the machines you train on.`;
	const url = `${SITE_URL}${seoPath(city)}`;
	return { title, description, alternates: { canonical: url }, openGraph: { title, description, url } };
}

export default async function CityPage({ params }: { params: Promise<Params> }) {
	const { city } = await params;
	const page = (await getSeoIndex()).cities.get(city);
	if (!page) notFound();

	return (
		<div className="flex min-h-full flex-col">
			<MarketingHeader />
			<main className="mx-auto w-full max-w-2xl px-6 py-14 md:py-16">
				<h1 className="text-main text-3xl font-semibold tracking-tight md:text-4xl">
					Gyms in {page.name}
				</h1>
				<p className="text-sub mt-4 text-[15px] leading-relaxed">
					{page.gyms.length} gyms in {page.name}, with the machines each one has.
				</p>

				{page.exercises.length > 0 && (
					<section className="mt-8">
						<h2 className="text-main text-lg font-medium">Find a machine in {page.name}</h2>
						<ul className="mt-3 flex flex-wrap gap-2">
							{page.exercises.map((ex) => (
								<li key={ex.slug}>
									<Link
										href={seoPath(page.slug, ex.slug)}
										className="border-border text-sub hover:text-main hover:bg-sub-alt inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition"
									>
										{ex.name}
										<span className="text-sub/70">{ex.gymCount}</span>
									</Link>
								</li>
							))}
						</ul>
					</section>
				)}

				<GymList gyms={[...page.gyms].sort((a, b) => b.unique_machines - a.unique_machines)} />
			</main>
		</div>
	);
}
