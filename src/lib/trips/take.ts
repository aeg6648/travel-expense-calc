// Copies of itineraries that come from elsewhere: a shared page or one of the
// site's finished plans.

import { cleanTrip, newId } from '@/lib/trips/clean';
import type { Trip } from '@/lib/trips/types';

/** A copy of a shared trip that can be edited without touching the original. */
export function tripFromShared(shared: Trip, shareId: string): Trip | null {
  const trip = cleanTrip({ ...shared, id: newId(), createdAt: new Date().toISOString(), share: undefined, packingList: undefined, updatedAt: undefined });
  return trip && { ...trip, activities: trip.activities.map(a => ({ ...a, id: newId() })), from: `trip:${shareId}` };
}

/** The trip that was copied from here before, if it is still on the list. */
export const takenBefore = (trips: Trip[], from: string): Trip | undefined =>
  trips.find(t => t.from === from || (from.startsWith('trip:') && t.share?.id === from.slice(5)));

