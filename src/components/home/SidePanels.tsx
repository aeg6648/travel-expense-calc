'use client';

import CelebTripsPanel from '@/components/CelebTripsPanel';
import HotCoursesPanel from '@/components/HotCoursesPanel';
import SeasonPanel from '@/components/SeasonPanel';
import TravelTipsPanel from '@/components/TravelTipsPanel';

/** The left column, on wide screens only. Phones never download it. */
export default function SidePanels({ month }: { month: number }) {
  return (
    <>
      <CelebTripsPanel />
      <SeasonPanel month={month} />
      <HotCoursesPanel />
      <TravelTipsPanel />
    </>
  );
}