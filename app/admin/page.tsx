'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/contexts/AuthContext';
import { Check, X, Building2, Dumbbell, Clock, Users, ShieldCheck, ImageIcon, Layers, Weight, Activity, Tag, Upload, MapPinOff, Info } from 'lucide-react';
import { FaInstagram } from 'react-icons/fa';
import { fetchAdminPending, fetchAdminUsers, adminAction, adminPhotoAction, makeAdmin, fetchBrands, adminUpdateBrandLogo, type Brand } from '@/lib/api';
import BrandLogo from '@/components/ui/BrandLogo';
import { formatPence } from '@/lib/practical-info';
import { PendingGym, PendingEquipment, PendingSuggestion, PendingRemoval, PendingPracticalInfo, PendingGymHours, PendingPhoto, PendingVariant, PendingWeightStack, PendingGymInstagram, PendingFreeWeights, PendingExerciseChange, AdminUser } from '@/types/admin';

type ActionState = Record<string, 'approving' | 'rejecting' | 'done'>;

const TABS = ['equipment', 'gyms', 'suggestions', 'removals', 'details', 'hours', 'photos', 'variants', 'weights', 'free-weights', 'instagram', 'exercises', 'brands', 'users'] as const;
type Tab = (typeof TABS)[number];

// Exercise mapping changes are confirmed by super admins only, so the tab is
// hidden from plain admins alongside user management.
const ADMIN_TABS = ['equipment', 'gyms', 'suggestions', 'removals', 'details', 'hours', 'photos', 'variants', 'weights', 'free-weights', 'instagram'] as const;

const TAB_LABELS: Record<Tab, string> = {
	equipment: 'equipment',
	gyms: 'gyms',
	suggestions: 'suggestions',
	removals: 'not here',
	details: 'day pass info',
	hours: 'opening hours',
	photos: 'photos',
	variants: 'variants',
	weights: 'weight stacks',
	'free-weights': 'free weights',
	instagram: 'instagram',
	exercises: 'exercise changes',
	brands: 'brands',
	users: 'users'
};

export default function AdminPage() {
	const { user } = useAuth();
	const router = useRouter();
	const [gyms, setGyms] = useState<PendingGym[]>([]);
	const [equipment, setEquipment] = useState<PendingEquipment[]>([]);
	const [users, setUsers] = useState<AdminUser[]>([]);
	const [loading, setLoading] = useState(true);
	const [actions, setActions] = useState<ActionState>({});
	const [promotingId, setPromotingId] = useState<string | null>(null);
	const [activeTab, setActiveTab] = useState<Tab>('equipment');
	const [suggestions, setSuggestions] = useState<PendingSuggestion[]>([]);
	const [removals, setRemovals] = useState<PendingRemoval[]>([]);
	const [practicalInfo, setPracticalInfo] = useState<PendingPracticalInfo[]>([]);
	const [gymHours, setGymHours] = useState<PendingGymHours[]>([]);
	const [photos, setPhotos] = useState<PendingPhoto[]>([]);
	const [variants, setVariants] = useState<PendingVariant[]>([]);
	const [weightStacks, setWeightStacks] = useState<PendingWeightStack[]>([]);
	const [gymInstagrams, setGymInstagrams] = useState<PendingGymInstagram[]>([]);
	const [freeWeights, setFreeWeights] = useState<PendingFreeWeights[]>([]);
	const [exerciseChanges, setExerciseChanges] = useState<PendingExerciseChange[]>([]);
	const [brands, setBrands] = useState<Brand[]>([]);
	const [brandSearch, setBrandSearch] = useState('');
	const [uploadingBrandId, setUploadingBrandId] = useState<number | null>(null);
	const [brandError, setBrandError] = useState<string | null>(null);
	const logoInputRef = useRef<HTMLInputElement>(null);
	const logoTargetRef = useRef<number | null>(null);

	const isSuperAdmin = user?.role === 'super_admin';

	useEffect(() => {
		if (!user) {
			router.push('/login');
			return;
		}
		if (user.role !== 'admin' && user.role !== 'super_admin') {
			router.push('/map');
			return;
		}

		fetchPending();

		// Evaluate the condition dynamically inside the effect instead of tracking its boolean state
		if (user.role === 'super_admin') {
			fetchUsers();
			fetchBrands()
				.then(setBrands)
				.catch((err) => console.error('Failed to fetch brands:', err));
		}
	}, [user, router]);

	const fetchPending = async () => {
		try {
			const data = await fetchAdminPending();
			setGyms(data.gyms || []);
			setEquipment(data.equipment || []);
			setSuggestions(data.suggestions || []);
			setRemovals(data.removals || []);
			setPracticalInfo(data.practicalInfo || []);
			setGymHours(data.gymHours || []);
			setPhotos(data.photos || []);
			setVariants(data.variants || []);
			setWeightStacks(data.weightStacks || []);
			setGymInstagrams(data.gymInstagrams || []);
			setFreeWeights(data.freeWeights || []);
			setExerciseChanges(data.exerciseChanges || []);
		} catch (err) {
			console.error('Failed to fetch pending:', err);
		} finally {
			setLoading(false);
		}
	};

	const fetchUsers = async () => {
		try {
			const data = await fetchAdminUsers();
			setUsers(data.users || []);
		} catch (err) {
			console.error('Failed to fetch users:', err);
		}
	};

	const pickLogo = (brandId: number) => {
		logoTargetRef.current = brandId;
		logoInputRef.current?.click();
	};

	const handleLogoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		const brandId = logoTargetRef.current;
		e.target.value = '';
		if (!file || brandId === null) return;
		setBrandError(null);
		setUploadingBrandId(brandId);
		try {
			const updated = await adminUpdateBrandLogo(brandId, file);
			setBrands((prev) => prev.map((b) => (b.id === brandId ? { ...b, logo_url: updated.logo_url } : b)));
		} catch (err) {
			console.error('Failed to update brand logo:', err);
			setBrandError(err instanceof Error ? err.message : 'Failed to update logo');
		} finally {
			setUploadingBrandId(null);
		}
	};

	const handleAction = async (
		type:
			| 'gym'
			| 'equipment'
			| 'suggestion'
			| 'removal'
			| 'practical-info'
			| 'gym-hours'
			| 'variant'
			| 'weight-stack'
			| 'gym-instagram'
			| 'free-weights'
			| 'exercise-change',
		id: number,
		action: 'approve' | 'reject'
	) => {
		const key = `${type}-${id}`;
		setActions((prev) => ({ ...prev, [key]: action === 'approve' ? 'approving' : 'rejecting' }));
		try {
			await adminAction(action, type, id);
			setActions((prev) => ({ ...prev, [key]: 'done' }));
			setTimeout(() => {
				if (type === 'gym') setGyms((prev) => prev.filter((g) => g.id !== id));
				else if (type === 'equipment') setEquipment((prev) => prev.filter((e) => e.id !== id));
				else if (type === 'variant') setVariants((prev) => prev.filter((v) => v.id !== id));
				else if (type === 'weight-stack') setWeightStacks((prev) => prev.filter((w) => w.id !== id));
				else if (type === 'gym-instagram') setGymInstagrams((prev) => prev.filter((gi) => gi.id !== id));
				else if (type === 'free-weights') setFreeWeights((prev) => prev.filter((fw) => fw.id !== id));
				else if (type === 'exercise-change') setExerciseChanges((prev) => prev.filter((ec) => ec.id !== id));
				else if (type === 'removal') setRemovals((prev) => prev.filter((r) => r.id !== id));
				else if (type === 'practical-info') setPracticalInfo((prev) => prev.filter((p) => p.id !== id));
				else if (type === 'gym-hours') setGymHours((prev) => prev.filter((h) => h.id !== id));
				else setSuggestions((prev) => prev.filter((s) => s.id !== id));
			}, 600);
		} catch (err) {
			console.error(`Failed to ${action}:`, err);
			setActions((prev) => {
				const next = { ...prev };
				delete next[key];
				return next;
			});
		}
	};

	const handlePhotoAction = async (id: number, action: 'approve' | 'reject') => {
		const key = `photo-${id}`;
		setActions((prev) => ({ ...prev, [key]: action === 'approve' ? 'approving' : 'rejecting' }));
		try {
			await adminPhotoAction(action, id);
			setActions((prev) => ({ ...prev, [key]: 'done' }));
			setTimeout(() => setPhotos((prev) => prev.filter((p) => p.id !== id)), 600);
		} catch (err) {
			console.error(`Failed to ${action} photo:`, err);
			setActions((prev) => {
				const next = { ...prev };
				delete next[key];
				return next;
			});
		}
	};

	const handleMakeAdmin = async (userId: string) => {
		setPromotingId(userId);
		try {
			await makeAdmin(userId);
			setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: 'admin' } : u)));
		} catch (err) {
			console.error('Failed to promote user:', err);
		} finally {
			setPromotingId(null);
		}
	};

	const formatDate = (d: string) =>
		new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

	if (loading) return <div className="text-sub p-8 text-sm">Loading admin dashboard...</div>;

	// Exercise changes only count towards the badge for the people who can action them.
	const totalPending =
		gyms.length + equipment.length + suggestions.length + removals.length + practicalInfo.length + gymHours.length + photos.length + variants.length +
		weightStacks.length + gymInstagrams.length + freeWeights.length +
		(isSuperAdmin ? exerciseChanges.length : 0);
	const visibleTabs = isSuperAdmin ? TABS : ADMIN_TABS;

	return (
		<div id="pageAdmin" className="content-grid py-8">
			<div className="full-width-padding mx-auto w-full max-w-3xl">
				{/* Header */}
				<div className="mb-6">
					<div className="mb-1 flex items-center gap-2">
						<h1 className="text-main text-xl font-semibold">Admin</h1>
						{totalPending > 0 && (
							<span className="bg-main text-bg rounded-full px-2 py-0.5 text-xs font-medium">
								{totalPending} pending
							</span>
						)}
						{isSuperAdmin && (
							<span className="border-border text-sub rounded-full border px-2 py-0.5 text-xs">
								super admin
							</span>
						)}
					</div>
					<p className="text-sub text-sm">Review and approve community submissions</p>
				</div>

				{/* Tabs Bar */}
				<div className="border-border scrollbar-none mb-4 flex gap-1 overflow-x-auto whitespace-nowrap border-b">
					{visibleTabs.map((tab) => (
						<button
							key={tab}
							onClick={() => setActiveTab(tab)}
							className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
								activeTab === tab
									? 'border-main text-main -mb-px'
									: 'text-sub hover:text-main border-transparent'
							}`}
						>
							{tab === 'equipment' && <Dumbbell className="h-3.5 w-3.5" />}
							{tab === 'gyms' && <Building2 className="h-3.5 w-3.5" />}
							{tab === 'suggestions' && <Dumbbell className="h-3.5 w-3.5" />}
							{tab === 'removals' && <MapPinOff className="h-3.5 w-3.5" />}
							{tab === 'details' && <Info className="h-3.5 w-3.5" />}
							{tab === 'hours' && <Clock className="h-3.5 w-3.5" />}
							{tab === 'photos' && <ImageIcon className="h-3.5 w-3.5" />}
							{tab === 'variants' && <Layers className="h-3.5 w-3.5" />}
							{tab === 'weights' && <Weight className="h-3.5 w-3.5" />}
							{tab === 'free-weights' && <Weight className="h-3.5 w-3.5" />}
							{tab === 'instagram' && <FaInstagram className="h-3.5 w-3.5" />}
							{tab === 'exercises' && <Activity className="h-3.5 w-3.5" />}
							{tab === 'brands' && <Tag className="h-3.5 w-3.5" />}
							{tab === 'users' && <Users className="h-3.5 w-3.5" />}

							<span className="capitalize">{TAB_LABELS[tab]}</span>

							{tab === 'equipment' && equipment.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{equipment.length}
								</span>
							)}
							{tab === 'gyms' && gyms.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{gyms.length}
								</span>
							)}
							{tab === 'suggestions' && suggestions.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{suggestions.length}
								</span>
							)}
							{tab === 'removals' && removals.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{removals.length}
								</span>
							)}
							{tab === 'details' && practicalInfo.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{practicalInfo.length}
								</span>
							)}
							{tab === 'hours' && gymHours.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{gymHours.length}
								</span>
							)}
							{tab === 'photos' && photos.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{photos.length}
								</span>
							)}
							{tab === 'variants' && variants.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{variants.length}
								</span>
							)}
							{tab === 'weights' && weightStacks.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{weightStacks.length}
								</span>
							)}
							{tab === 'free-weights' && freeWeights.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{freeWeights.length}
								</span>
							)}
							{tab === 'instagram' && gymInstagrams.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{gymInstagrams.length}
								</span>
							)}
							{tab === 'exercises' && exerciseChanges.length > 0 && (
								<span className="bg-sub-alt text-sub rounded-full px-1.5 py-0.5 text-xs">
									{exerciseChanges.length}
								</span>
							)}
						</button>
					))}
				</div>

				{/* Equipment Tab Content */}
				{activeTab === 'equipment' && (
					<div className="space-y-2">
						{equipment.length === 0 ? (
							<EmptyState label="No pending equipment entries found" />
						) : (
							equipment.map((e) => {
								const key = `equipment-${e.id}`;
								const state = actions[key];
								return (
									<div
										key={e.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
											{e.image_url ? (
												<Image
													src={e.image_url}
													alt={e.name}
													fill
													sizes="40px"
													className="object-cover"
												/>
											) : (
												<Dumbbell className="text-sub h-4 w-4" />
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">
												{[e.brand, e.series, e.name].filter(Boolean).join(' ')}
											</p>
											<div className="text-sub mt-0.5 flex items-center gap-2 text-xs">
												<span className="bg-main/10 text-sub rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase">
													{e.type === 'pin_loaded' ? 'Pin loaded' : 'Plate loaded'}
												</span>
												<span className="flex items-center gap-1">
													<Clock className="h-3 w-3" />
													{formatDate(e.created_at)}
												</span>
												{e.submitted_by && <span>by {e.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('equipment', e.id, 'approve')}
											onReject={() => handleAction('equipment', e.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Gyms Tab Content */}
				{activeTab === 'gyms' && (
					<div className="space-y-2">
						{gyms.length === 0 ? (
							<EmptyState label="No pending gyms found" />
						) : (
							gyms.map((g) => {
								const key = `gym-${g.id}`;
								const state = actions[key];
								return (
									<div
										key={g.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
											<Building2 className="text-sub h-4 w-4" />
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">{g.name}</p>
											<div className="text-sub mt-0.5 flex items-center gap-2 text-xs">
												{(g.city || g.country) && (
													<span>{[g.city, g.country].filter(Boolean).join(', ')}</span>
												)}
												<span className="flex items-center gap-1">
													<Clock className="h-3 w-3" />
													{formatDate(g.created_at)}
												</span>
												{g.submitted_by && <span>by {g.submitted_by}</span>}
											</div>
											{g.instagram && <p className="text-sub mt-0.5 text-xs">@{g.instagram}</p>}
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('gym', g.id, 'approve')}
											onReject={() => handleAction('gym', g.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Suggestions Tab Content */}
				{activeTab === 'suggestions' && (
					<div className="space-y-2">
						{suggestions.length === 0 ? (
							<EmptyState label="No pending equipment linking suggestions" />
						) : (
							suggestions.map((s) => {
								const key = `suggestion-${s.id}`;
								const state = actions[key];
								return (
									<div
										key={s.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
											{s.equipment_image_url ? (
												<Image
													src={s.equipment_image_url}
													alt={s.equipment_name}
													fill
													sizes="40px"
													className="object-cover"
												/>
											) : (
												<Dumbbell className="text-sub h-4 w-4" />
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">{s.equipment_name}</p>
											<div className="text-sub mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
												<span className="text-main font-medium">{s.gym_name}</span>
												<span className="bg-sub-alt text-main rounded px-1 font-mono text-[11px] font-medium">
													×{s.quantity}
												</span>
												<span className="flex items-center gap-1">
													<Clock className="h-3 w-3" />
													{formatDate(s.created_at)}
												</span>
												{s.submitted_by && <span>by {s.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('suggestion', s.id, 'approve')}
											onReject={() => handleAction('suggestion', s.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Day pass info suggestions Tab Content */}
				{activeTab === 'details' && (
					<div className="space-y-2">
						{practicalInfo.length === 0 ? (
							<EmptyState label="No pending day pass suggestions" />
						) : (
							practicalInfo.map((p) => {
								const key = `practical-info-${p.id}`;
								const state = actions[key];
								const yesNo = (v: boolean | null | undefined) => (v === true ? 'Yes' : v === false ? 'No' : 'Unknown');
								const price = (v: number | null | undefined) => (v === null || v === undefined ? 'Unknown' : formatPence(v));
								const rows: { label: string; current: string; proposed: string | null }[] = [
									{ label: 'Day pass available', current: yesNo(p.day_pass_available), proposed: p.pending_practical_info.day_pass_available === undefined ? null : yesNo(p.pending_practical_info.day_pass_available) },
									{ label: 'Day pass price', current: price(p.day_pass_price_pence), proposed: p.pending_practical_info.day_pass_price_pence === undefined ? null : price(p.pending_practical_info.day_pass_price_pence) },
									{ label: 'Open 24/7', current: yesNo(p.is_24_7), proposed: p.pending_practical_info.is_24_7 === undefined ? null : yesNo(p.pending_practical_info.is_24_7) },
									{ label: 'Day pass link', current: p.day_pass_url ?? 'Unknown', proposed: p.pending_practical_info.day_pass_url ?? null }
								].filter((r) => r.proposed !== null);
								return (
									<div
										key={p.id}
										className={`bg-surface flex items-start gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">{p.name}</p>
											<p className="text-sub text-xs">
												{[p.city, p.country].filter(Boolean).join(', ')}
												{p.submitted_by && ` · by ${p.submitted_by}`}
											</p>
											<div className="mt-2 space-y-1 text-xs">
												{rows.map((r) => (
													<p key={r.label} className="text-sub break-all">
														{r.label}: {r.current} <span className="text-main">to {r.proposed}</span>
													</p>
												))}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('practical-info', p.id, 'approve')}
											onReject={() => handleAction('practical-info', p.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Opening hours suggestions Tab Content */}
				{activeTab === 'hours' && (
					<div className="space-y-2">
						{gymHours.length === 0 ? (
							<EmptyState label="No pending opening hours suggestions" />
						) : (
							gymHours.map((h) => {
								const key = `gym-hours-${h.id}`;
								const state = actions[key];
								return (
									<div
										key={h.id}
										className={`bg-surface rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="flex items-start gap-4">
											<div className="min-w-0 flex-1">
												<p className="text-main text-sm font-medium">{h.name}</p>
												<p className="text-sub text-xs">
													{[h.city, h.country].filter(Boolean).join(', ')}
													{h.submitted_by && ` · by ${h.submitted_by}`}
												</p>
											</div>
											<ActionButtons
												state={state}
												onApprove={() => handleAction('gym-hours', h.id, 'approve')}
												onReject={() => handleAction('gym-hours', h.id, 'reject')}
											/>
										</div>
										<div className="mt-3 grid gap-4 text-xs sm:grid-cols-2">
											<div>
												<p className="text-sub mb-1 font-medium">Current</p>
												{h.current_hours?.length ? (
													h.current_hours.map((line) => <p key={line} className="text-sub">{line}</p>)
												) : (
													<p className="text-sub">No hours yet</p>
												)}
											</div>
											<div>
												<p className="text-main mb-1 font-medium">Suggested</p>
												{h.pending_hours.map((line) => (
													<p key={line} className="text-main">{line}</p>
												))}
											</div>
										</div>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Not here (chain template removal) Tab Content */}
				{activeTab === 'removals' && (
					<div className="space-y-2">
						{removals.length === 0 ? (
							<EmptyState label="No pending not here reports" />
						) : (
							removals.map((r) => {
								const key = `removal-${r.id}`;
								const state = actions[key];
								return (
									<div
										key={r.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
											{r.equipment_image_url ? (
												<Image
													src={r.equipment_image_url}
													alt={r.equipment_name}
													fill
													sizes="40px"
													className="object-cover"
												/>
											) : (
												<Dumbbell className="text-sub h-4 w-4" />
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">{r.equipment_name}</p>
											<div className="text-sub mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
												<span className="text-main font-medium">{r.gym_name}</span>
												<span>chain standard, reported not here</span>
												<span className="flex items-center gap-1">
													<Clock className="h-3 w-3" />
													{formatDate(r.created_at)}
												</span>
												{r.submitted_by && <span>by {r.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('removal', r.id, 'approve')}
											onReject={() => handleAction('removal', r.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Photos Tab Content */}
				{activeTab === 'photos' && (
					<div className="space-y-2">
						{photos.length === 0 ? (
							<EmptyState label="No pending photo submissions" />
						) : (
							photos.map((p) => {
								const key = `photo-${p.id}`;
								const state = actions[key];
								return (
									<div
										key={p.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										{p.image_url ? (
											<Image
												src={p.image_url}
												alt={p.name}
												width={56}
												height={56}
												className="h-14 w-14 shrink-0 rounded-xl object-cover"
											/>
										) : (
											<div className="bg-sub-alt flex h-14 w-14 shrink-0 items-center justify-center rounded-xl">
												<ImageIcon className="text-sub h-5 w-5" />
											</div>
										)}
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">
												{[p.brand, p.series, p.name].filter(Boolean).join(' ')}
											</p>
											<div className="text-sub mt-0.5 flex items-center gap-2 text-xs">
												<span className="flex items-center gap-1">
													<Clock className="h-3 w-3" />
													{formatDate(p.photo_uploaded_at)}
												</span>
												{p.submitted_by && <span>by {p.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handlePhotoAction(p.id, 'approve')}
											onReject={() => handlePhotoAction(p.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Variants Tab Content */}
				{activeTab === 'variants' && (
					<div className="space-y-2">
						{variants.length === 0 ? (
							<EmptyState label="No pending variant submissions" />
						) : (
							variants.map((v) => {
								const key = `variant-${v.id}`;
								const state = actions[key];
								return (
									<div
										key={v.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
											{v.equipment_image_url ? (
												<Image
													src={v.equipment_image_url}
													alt={v.equipment_name}
													fill
													sizes="40px"
													className="object-cover"
												/>
											) : (
												<Layers className="text-sub h-4 w-4" />
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">{v.label}</p>
											<div className="text-sub mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
												<span className="text-main font-medium">{v.equipment_name}</span>
												<span className="bg-sub-alt text-main rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase">
													{v.variation_type}
												</span>
												<span className="flex items-center gap-1">
													<Clock className="h-3 w-3" />
													{formatDate(v.created_at)}
												</span>
												{v.submitted_by && <span>by {v.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('variant', v.id, 'approve')}
											onReject={() => handleAction('variant', v.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Weight Stacks Tab Content */}
				{activeTab === 'weights' && (
					<div className="space-y-2">
						{weightStacks.length === 0 ? (
							<EmptyState label="No pending weight stack changes" />
						) : (
							weightStacks.map((w) => {
								const key = `weight-stack-${w.id}`;
								const state = actions[key];
								return (
									<div
										key={w.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
											{w.image_url ? (
												<Image
													src={w.image_url}
													alt={w.name}
													fill
													sizes="40px"
													className="object-cover"
												/>
											) : (
												<Weight className="text-sub h-4 w-4" />
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">
												{[w.brand, w.series, w.name].filter(Boolean).join(' ')}
											</p>
											<div className="text-sub mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
												<span className="text-main font-medium">
													{w.weight_stack != null ? `${w.weight_stack}kg` : 'none'} → {w.pending_weight_stack}kg
												</span>
												{w.submitted_by && <span>by {w.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('weight-stack', w.id, 'approve')}
											onReject={() => handleAction('weight-stack', w.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Free Weights Tab Content */}
				{activeTab === 'free-weights' && (
					<div className="space-y-2">
						{freeWeights.length === 0 ? (
							<EmptyState label="No pending free weights updates" />
						) : (
							freeWeights.map((fw) => {
								const key = `free-weights-${fw.id}`;
								const state = actions[key];
								const range =
									fw.dumbbell_min_kg != null && fw.dumbbell_max_kg != null
										? `${fw.dumbbell_min_kg}-${fw.dumbbell_max_kg}kg`
										: 'unknown range';
								return (
									<div
										key={fw.id}
										className={`bg-surface rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="flex items-start gap-4">
											<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
												{fw.image_url ? (
													<Image
														src={fw.image_url}
														alt={fw.gym_name}
														fill
														sizes="40px"
														className="object-cover"
													/>
												) : (
													<Weight className="text-sub h-4 w-4" />
												)}
											</div>
											<div className="min-w-0 flex-1">
												<p className="text-main text-sm font-medium">{fw.gym_name}</p>
												<div className="text-sub mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
													{[fw.city, fw.country].filter(Boolean).length > 0 && (
														<span>{[fw.city, fw.country].filter(Boolean).join(', ')}</span>
													)}
													<span>Dumbbells {range}</span>
													<span className="flex items-center gap-1">
														<Clock className="h-3 w-3" />
														{formatDate(fw.created_at)}
													</span>
													{fw.submitted_by && <span>by {fw.submitted_by}</span>}
												</div>
											</div>
											<ActionButtons
												state={state}
												onApprove={() => handleAction('free-weights', fw.id, 'approve')}
												onReject={() => handleAction('free-weights', fw.id, 'reject')}
											/>
										</div>
										<div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
											<MetricPill label="Dumbbell racks" value={fw.dumbbell_racks} />
											<MetricPill label="Squat racks" value={fw.squat_racks} />
											<MetricPill label="Flat benches" value={fw.flat_benches} />
											<MetricPill label="Incline benches" value={fw.incline_benches} />
											<MetricPill label="Platforms" value={fw.platforms} />
											<MetricPill label="Preacher curl" value={fw.preacher_curl_stations} />
										</div>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Instagram Tab Content */}
				{activeTab === 'instagram' && (
					<div className="space-y-2">
						{gymInstagrams.length === 0 ? (
							<EmptyState label="No pending Instagram suggestions" />
						) : (
							gymInstagrams.map((gi) => {
								const key = `gym-instagram-${gi.id}`;
								const state = actions[key];
								return (
									<div
										key={gi.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
											{gi.image_url ? (
												<Image
													src={gi.image_url}
													alt={gi.name}
													fill
													sizes="40px"
													className="object-cover"
												/>
											) : (
												<FaInstagram className="text-sub h-4 w-4" />
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">{gi.name}</p>
											<div className="text-sub mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
												<a
													href={`https://instagram.com/${gi.pending_instagram}`}
													target="_blank"
													rel="noreferrer"
													className="text-main font-medium hover:underline"
												>
													@{gi.pending_instagram}
												</a>
												{[gi.city, gi.country].filter(Boolean).length > 0 && (
													<span>{[gi.city, gi.country].filter(Boolean).join(', ')}</span>
												)}
												{gi.submitted_by && <span>by {gi.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('gym-instagram', gi.id, 'approve')}
											onReject={() => handleAction('gym-instagram', gi.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Exercise Changes Tab Content (super_admin only) */}
				{activeTab === 'exercises' && isSuperAdmin && (
					<div className="space-y-2">
						{exerciseChanges.length === 0 ? (
							<EmptyState label="No pending exercise mapping changes" />
						) : (
							exerciseChanges.map((ec) => {
								const key = `exercise-change-${ec.id}`;
								const state = actions[key];
								return (
									<div
										key={ec.id}
										className={`bg-surface flex items-center gap-4 rounded-2xl p-4 transition-opacity duration-300 ${
											state === 'done' ? 'opacity-0' : 'opacity-100'
										}`}
									>
										<div className="bg-sub-alt relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl">
											{ec.image_url ? (
												<Image
													src={ec.image_url}
													alt={ec.name}
													fill
													sizes="40px"
													className="object-cover"
												/>
											) : (
												<Activity className="text-sub h-4 w-4" />
											)}
										</div>
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">
												{[ec.brand, ec.series, ec.name].filter(Boolean).join(' ')}
											</p>
											<div className="text-sub mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
												<span className="text-main font-medium">
													{ec.current_exercise_name || 'none'} → {ec.pending_exercise_name || 'none'}
												</span>
												{(ec.current_secondary_exercise_name ||
													ec.pending_secondary_exercise_name) && (
													<span>
														secondary: {ec.current_secondary_exercise_name || 'none'} →{' '}
														{ec.pending_secondary_exercise_name || 'none'}
													</span>
												)}
												{ec.submitted_by && <span>by {ec.submitted_by}</span>}
											</div>
										</div>
										<ActionButtons
											state={state}
											onApprove={() => handleAction('exercise-change', ec.id, 'approve')}
											onReject={() => handleAction('exercise-change', ec.id, 'reject')}
										/>
									</div>
								);
							})
						)}
					</div>
				)}

				{/* Brands Tab Content (super_admin only) */}
				{activeTab === 'brands' && isSuperAdmin && (
					<div className="space-y-2">
						<input
							ref={logoInputRef}
							type="file"
							accept="image/*"
							className="hidden"
							onChange={handleLogoSelected}
						/>
						<input
							type="search"
							value={brandSearch}
							onChange={(e) => setBrandSearch(e.target.value)}
							placeholder="Search brands..."
							aria-label="Search brands"
							className="border-border bg-surface text-main placeholder:text-sub mb-2 w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-main/50"
						/>
						{brandError && <p className="text-xs text-red-400">{brandError}</p>}
						{brands.length === 0 ? (
							<EmptyState label="No brands found" />
						) : (
							brands
								.filter((b) => b.name.toLowerCase().includes(brandSearch.trim().toLowerCase()))
								.map((b) => (
									<div key={b.id} className="bg-surface flex items-center gap-4 rounded-2xl p-4">
										<BrandLogo name={b.name} logoUrl={b.logo_url} className="h-12 w-12" />
										<div className="min-w-0 flex-1">
											<p className="text-main text-sm font-medium">{b.name}</p>
											<p className="text-sub text-xs">
												{b.equipment_count} machines{b.logo_url ? '' : ' · no logo'}
											</p>
										</div>
										<button
											onClick={() => pickLogo(b.id)}
											disabled={uploadingBrandId === b.id}
											className="border-border text-sub hover:border-main/50 hover:text-main flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition disabled:opacity-40"
										>
											<Upload className="h-3.5 w-3.5" />
											{uploadingBrandId === b.id ? 'Uploading...' : b.logo_url ? 'Change logo' : 'Add logo'}
										</button>
									</div>
								))
						)}
					</div>
				)}

				{/* Users Tab Content (super_admin only) */}
				{activeTab === 'users' && isSuperAdmin && (
					<div className="space-y-2">
						{users.length === 0 ? (
							<EmptyState label="No registered user profiles found" />
						) : (
							users.map((u) => (
								<div
									key={u.id}
									className="bg-surface flex items-center gap-4 rounded-2xl p-4"
								>
									<div className="bg-sub-alt flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
										<Users className="text-sub h-4 w-4" />
									</div>
									<div className="min-w-0 flex-1">
										<p className="text-main text-sm font-medium">{u.email}</p>
										<div className="mt-0.5 flex items-center gap-2">
											<RoleBadge role={u.role} />
											<span className="text-sub flex items-center gap-1 text-xs">
												<Clock className="h-3 w-3" />
												{formatDate(u.created_at)}
											</span>
										</div>
									</div>
									{u.role === 'user' && (
										<button
											onClick={() => handleMakeAdmin(u.id)}
											disabled={promotingId === u.id}
											className="border-border text-sub hover:border-main/50 hover:text-main flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition disabled:opacity-40"
										>
											<ShieldCheck className="h-3.5 w-3.5" />
											{promotingId === u.id ? 'Promoting...' : 'Make admin'}
										</button>
									)}
								</div>
							))
						)}
					</div>
				)}
			</div>
		</div>
	);
}

/* ── UI Subcomponents ── */

function RoleBadge({ role }: { role: string }) {
	if (role === 'super_admin')
		return (
			<span className="bg-main text-bg rounded px-1.5 py-0.5 text-[10px] text-xs font-semibold uppercase tracking-wide">
				super admin
			</span>
		);
	if (role === 'admin')
		return (
			<span className="bg-main/10 text-sub rounded px-1.5 py-0.5 text-[10px] text-xs font-semibold uppercase tracking-wide">
				admin
			</span>
		);
	return (
		<span className="bg-sub-alt text-sub rounded px-1.5 py-0.5 text-[10px] text-xs font-semibold uppercase tracking-wide">
			user
		</span>
	);
}

function ActionButtons({
	state,
	onApprove,
	onReject
}: {
	state?: 'approving' | 'rejecting' | 'done';
	onApprove: () => void;
	onReject: () => void;
}) {
	if (state === 'done') return <Check className="h-4 w-4 shrink-0 text-green-400" />;
	return (
		<div className="flex shrink-0 items-center gap-2">
			<button
				onClick={onReject}
				disabled={!!state}
				aria-label="Reject"
				className="border-border text-sub flex h-8 w-8 items-center justify-center rounded-lg border transition hover:border-red-500/50 hover:text-red-400 disabled:opacity-40"
			>
				<X className="h-3.5 w-3.5" />
			</button>
			<button
				onClick={onApprove}
				disabled={!!state}
				aria-label="Approve"
				className="border-border text-sub flex h-8 w-8 items-center justify-center rounded-lg border transition hover:border-green-500/50 hover:text-green-400 disabled:opacity-40"
			>
				<Check className="h-3.5 w-3.5" />
			</button>
		</div>
	);
}

function MetricPill({ label, value }: { label: string; value: number }) {
	return (
		<div className="border-border bg-bg/30 rounded-xl border px-3 py-2">
			<p className="text-sub text-[11px]">{label}</p>
			<p className="text-main text-sm font-semibold">{value}</p>
		</div>
	);
}

function EmptyState({ label }: { label: string }) {
	return (
		<div className="flex w-full flex-col items-center justify-center py-16 text-center">
			<div className="bg-sub-alt mb-3 rounded-full p-4">
				<Check className="text-sub h-6 w-6" />
			</div>
			<p className="text-sub text-sm">{label}</p>
		</div>
	);
}
