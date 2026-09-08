"use client";

import { useState } from "react";
import { useMembershipTransition } from "./membershipTransition";
import { FormError } from "./requestState";

export default function MembershipRecovery() {
  const transition = useMembershipTransition();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  return <section className="alert alert-info mb-6 flex flex-wrap" aria-label="Refresh household access">
    <p>Your household membership is saved. Refresh your session to update access on this device.</p>
    <button className="btn btn-sm" disabled={pending} aria-busy={pending} onClick={async () => {
      setPending(true);
      try { await transition(false); } catch (error) { setError(error); setPending(false); }
    }}>{pending ? "Refreshing…" : "Refresh access"}</button>
    <FormError error={error} />
  </section>;
}
