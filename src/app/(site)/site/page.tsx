import { CalendarDays } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { QuoteStarter } from "@/components/site/QuoteStarter";
import { RoomSetter } from "@/components/site/RoomSetter";
import { WeekendYear, type WeekendDay } from "@/components/site/WeekendYear";
import { LAST_MONTH, TODAY } from "@/lib/clock";
import { addMonths, dayKind, longDay, monthOf } from "@/lib/dates";
import { photos, spacePhotos } from "@/lib/photos";
import { monthOffers, tourDays } from "@/lib/server/public";
import { capacity, MIN_GUESTS, ROOM_IDS, roomSizes, spaceNames, type RoomId } from "@/lib/venue";

/** Every Friday, Saturday and Sunday that can still be booked, from the same calendar the office uses. */
async function weekendDays() {
  const months: string[] = [];
  for (let month = monthOf(TODAY); month <= LAST_MONTH; month = addMonths(month, 1)) months.push(month);
  const days = (await Promise.all(months.map((month) => monthOffers(month, MIN_GUESTS, "seated")))).flat();
  return days.filter((day) => !day.past && dayKind(day.date) !== "weekday");
}

export default async function HomePage() {
  const [weekends, tours] = await Promise.all([weekendDays(), tourDays()]);
  const inRoom = (room: RoomId): WeekendDay[] => weekends.map(({ date, spaces }) => {
    const { state, room: price } = spaces.find((offer) => offer.space === room)!;
    return { date, state, room: price };
  });
  const freeSaturdays = (room: RoomId) => inRoom(room).filter((day) => day.state === "free" && dayKind(day.date) === "saturday");
  const nextSaturday = (room: RoomId) => freeSaturdays(room)[0].date;
  const saturdays = weekends.filter((day) => dayKind(day.date) === "saturday").length;
  const nextTour = tours.find((day) => day.times.length > 0);

  return (
    <>
      <section className="wrap hero">
        <h1>A brick hall in Germantown for weddings and company dinners</h1>
        <div>
          <Photo photo={photos.hallDinner} sizes="(max-width: 860px) 200vw, 1280px" priority />
          <QuoteStarter firstDate={nextSaturday("main-hall")} />
        </div>
      </section>

      <RoomSetter date={nextSaturday("main-hall")} />

      <section className="wrap rooms">
        <h2>Two rooms and a courtyard</h2>
        {ROOM_IDS.map((room) => (
          <Link key={room} href={`/build?date=${nextSaturday(room)}&space=${room}&guests=${capacity[room].seated}`}>
            <Photo photo={spacePhotos[room]} sizes={room === "main-hall" ? "(max-width: 860px) 100vw, 800px" : "(max-width: 860px) 100vw, 460px"} />
            <h3>{spaceNames[room]}</h3>
            <p>{capacity[room].seated} seated or {capacity[room].cocktail} standing, {roomSizes[room].width} by {roomSizes[room].depth} feet</p>
          </Link>
        ))}
      </section>

      <section className="wrap weekends">
        <div className="sheet">
          <header>
            <div>
              <h2>{freeSaturdays("main-hall").length} of the next {saturdays} Saturdays are free</h2>
              <p className="lead">The Main Hall, with Fridays on top and Sundays at the bottom.</p>
            </div>
            <ul className="year-key">
              <li><i data-state="free" />Free</li>
              <li><i data-state="held" />On hold</li>
              <li><i data-state="booked" />Booked</li>
            </ul>
          </header>
          <WeekendYear days={inRoom("main-hall")} first={nextSaturday("main-hall")} />
        </div>
      </section>

      <section className="wrap visit">
        <Photo photo={photos.candles} sizes="(max-width: 860px) 200vw, 1280px" />
        <div className="summary">
          <h2>Come and see it</h2>
          <p>{nextTour ? `The next free tour is on ${longDay(nextTour.date)} at ${nextTour.times[0]}.` : "Tours take about half an hour, on weekdays."}</p>
          <Link className="btn btn-primary" href="/tour"><CalendarDays /> Book a tour</Link>
        </div>
      </section>
    </>
  );
}

function Photo({ photo, sizes, priority }: { photo: (typeof photos)[keyof typeof photos]; sizes: string; priority?: boolean }) {
  return <div className="photo"><Image src={photo.src} alt={photo.alt} fill sizes={sizes} preload={priority} /></div>;
}
