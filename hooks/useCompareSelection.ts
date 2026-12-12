'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { MAX_COMPARE } from '@/lib/compare';

export interface CompareItem {
	id: number;
	name: string;
}

const KEY = 'gym_compare';
const EVENT = 'gym-compare-change';

function parse(raw: string): CompareItem[] {
	try {
		const value: unknown = JSON.parse(raw);
		if (!Array.isArray(value)) return [];
		return value
			.filter(
				(v): v is CompareItem =>
					!!v && typeof v.id === 'number' && Number.isInteger(v.id) && typeof v.name === 'string'
			)
			.slice(0, MAX_COMPARE);
	} catch {
		return [];
	}
}

const read = () => {
	try {
		return window.sessionStorage.getItem(KEY) ?? '';
	} catch {
		return '';
	}
};

function write(items: CompareItem[]) {
	try {
		window.sessionStorage.setItem(KEY, JSON.stringify(items));
	} catch {
		// Storage can be blocked; the selection then just doesn't persist.
	}
	window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
	window.addEventListener(EVENT, onChange);
	window.addEventListener('storage', onChange);
	return () => {
		window.removeEventListener(EVENT, onChange);
		window.removeEventListener('storage', onChange);
	};
}

/** The gyms picked for comparison, shared across components and kept for the tab's session. */
export function useCompareSelection() {
	const raw = useSyncExternalStore(subscribe, read, () => '');
	const items = useMemo(() => parse(raw), [raw]);

	const toggle = useCallback((item: CompareItem) => {
		const current = parse(read());
		if (current.some((c) => c.id === item.id)) {
			write(current.filter((c) => c.id !== item.id));
		} else if (current.length < MAX_COMPARE) {
			write([...current, item]);
		}
	}, []);
	const remove = useCallback((id: number) => write(parse(read()).filter((c) => c.id !== id)), []);
	const clear = useCallback(() => write([]), []);

	return { items, has: (id: number) => items.some((c) => c.id === id), full: items.length >= MAX_COMPARE, toggle, remove, clear };
}
