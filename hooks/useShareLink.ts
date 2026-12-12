'use client';

import { useCallback } from 'react';
import { useToastContext } from '@/app/contexts/ToastContext';

/** Copies the current page URL (kept in step with the map by useMapUrlState). */
export function useShareLink() {
	const { addToast } = useToastContext();

	return useCallback(async () => {
		try {
			await navigator.clipboard.writeText(window.location.href);
			addToast('Link copied', 'success');
		} catch {
			// No clipboard permission, or an insecure context.
			addToast("Couldn't copy the link", 'error');
		}
	}, [addToast]);
}
