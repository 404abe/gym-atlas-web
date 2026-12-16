import type { ExerciseRef } from './equipment';

export interface GymChain {
	id: number;
	name: string;
	slug: string;
	logo_url: string | null;
}

export interface Gym {
	created_at: string | number | Date;
	is_favorite: boolean;
	id: number;
	name: string;
	slug?: string;
	address?: string | null;
	city?: string;
	country?: string;
	instagram?: string | null;
	lat: number;
	lng: number;
	total_equipment: number;
	unique_machines: number;
	rating?: number;
	avg_rating?: number;
	user_rating?: number;
	favourites?: number;
	image_url?: string;
	chain_id?: number | null;
	chain?: GymChain | null;
	opening_hours?: {
		openNow?: boolean;
		periods: {
			open: { day: number; hour: number; minute: number };
			close?: { day: number; hour: number; minute: number };
		}[];
		nextCloseTime?: string;
		weekdayDescriptions?: string[];
	};
	hours_updated_at?: string;
	/** null or missing means unknown, never "no" or free. */
	day_pass_available?: boolean | null;
	day_pass_price_pence?: number | null;
	is_24_7?: boolean | null;
	practical_info_verified_at?: string | null;
	/** Link to the gym's day pass or join page. Only set after an admin approves it. */
	day_pass_url?: string | null;
	/** 'community' once an admin approved hours a contributor suggested; otherwise from Google. */
	hours_source?: 'google' | 'community' | null;
	practical_info_pending?: boolean | null;
	hours_pending?: boolean | null;
	equipment_images?: string[];
	free_weights?: GymFreeWeights | null;
}

export interface GymFreeWeights {
	gym_id: number;
	dumbbell_min_kg: number | null;
	dumbbell_max_kg: number | null;
	dumbbell_racks: number;
	squat_racks: number;
	flat_benches: number;
	incline_benches: number;
	platforms: number;
	preacher_curl_stations: number;
	verified: boolean;
	updated_at?: string;
}

export type GymFreeWeightsInput = Omit<GymFreeWeights, 'gym_id' | 'verified' | 'updated_at'>;

export interface GymEquipment {
	equipment_id: number;
	brand: string;
	series: string;
	name: string;
	full_name: string;
	quantity: number;
	image_url?: string | null;
	status?: 'approved' | 'pending';
	source?: 'community' | 'chain_template';
}

export interface GymWithQuantity {
	id: number;
	name: string;
	city?: string;
	quantity: number;
	avg_rating?: number;
}
