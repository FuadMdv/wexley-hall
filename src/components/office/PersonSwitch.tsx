"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { send } from "@/lib/request";
import { useAction } from "./useAction";

type Person = { id: string; name: string; role: string };

const initials = (name: string) => name.split(" ").map((word) => word[0]).join("");

/** Changes who is using the office, to see what each role may see. A sign-in would take its place. */
export function PersonSwitch({ people, current }: { people: Person[]; current: string }) {
  const router = useRouter();
  const list = useRef<HTMLDivElement>(null);
  const { isBusy, error, run } = useAction();
  const person = people.find((item) => item.id === current)!;

  const change = (id: string) => run(async () => {
    await send("/api/office/person", "POST", { id });
    list.current?.hidePopover();
    router.refresh();
  });

  return (
    <div className="person">
      <button className="person-now" popoverTarget="people">
        <PersonLine person={person} />
        <ChevronsUpDown />
      </button>
      <div className="person-list" id="people" popover="auto" ref={list}>
        <p>Use the office as</p>
        {people.map((item) => (
          <button key={item.id} aria-current={item.id === current || undefined} disabled={isBusy} onClick={() => change(item.id)}>
            <PersonLine person={item} />
            {item.id === current && <Check />}
          </button>
        ))}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </div>
  );
}

function PersonLine({ person }: { person: Person }) {
  return (
    <>
      <i aria-hidden="true">{initials(person.name)}</i>
      <span><b>{person.name}</b><small>{person.role}</small></span>
    </>
  );
}
