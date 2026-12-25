import type { Metadata } from "next";
import Image from "next/image";
import { TourForm } from "@/components/site/TourForm";
import { photos } from "@/lib/photos";
import { TOUR_TIMES, tourDays } from "@/lib/server/public";

export const metadata: Metadata = { title: "Book a tour" };

export default async function TourPage() {
  return (
    <div className="wrap tour">
      <TourForm days={await tourDays()} times={TOUR_TIMES} />
      <div className="photo"><Image src={photos.hallEmpty.src} alt={photos.hallEmpty.alt} fill sizes="(max-width: 860px) 200vw, 1100px" preload /></div>
    </div>
  );
}
