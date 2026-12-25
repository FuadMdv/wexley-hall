"use client";

import { Check, Mail } from "lucide-react";
import { useState } from "react";
import { contractEmail } from "@/lib/contract";
import type { LeadRow } from "@/lib/server/office";
import { Drawer } from "../Drawer";

type ContractDrawerProps = { lead: LeadRow; sender: string; depositPaid: boolean; isBusy: boolean; onSent: () => void; onClose: () => void };

/** The email is only drafted here. A person reads it, attaches the contract and sends it from their own mail. */
export function ContractDrawer({ lead, sender, depositPaid, isBusy, onSent, onClose }: ContractDrawerProps) {
  const draft = contractEmail({ customer: lead.contact.name, sender, package: lead.package, quote: lead.quote, depositPaid });
  const [body, setBody] = useState(draft.body);
  const mail = `mailto:${lead.contact.email}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(body)}`;
  return (
    <Drawer title="Contract email" onClose={onClose}>
      <div className="form">
        <p><b>{draft.subject}</b></p>
        <textarea className="draft" aria-label="Email text" value={body} onChange={(e) => setBody(e.target.value)} />
        <p className="quiet">Attach the contract in your mail before you send it.</p>
        <div className="actions">
          <a className="btn btn-primary" href={mail}><Mail /> Open in mail</a>
          <button className="btn" disabled={isBusy} onClick={onSent}><Check /> Mark as sent</button>
        </div>
      </div>
    </Drawer>
  );
}
