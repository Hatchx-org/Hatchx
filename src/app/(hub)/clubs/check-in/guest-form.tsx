"use client";

import { useActionState, useState } from "react";
import { guestCheckIn } from "./actions";

export default function GuestForm({ code }: { code: string }) {
  const [state, submit, pending] = useActionState(guestCheckIn, null);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const [osis, setOsis] = useState("");
  const [so, setSo] = useState("");
  if (state?.ok) return <p role="status" className="mt-5 text-cream">{state.message}</p>;
  const field = "mt-1 min-h-11 w-full rounded-control bg-content-bg px-3 text-ink";
  return <form action={submit} className="mt-5 grid gap-3 text-cream">
    <input type="hidden" name="code" value={code} />
    <div hidden><input name="website" tabIndex={-1} autoComplete="off" /></div>
    <label>Full name<input className={field} name="name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required /></label>
    <label>Grade<select className={field} name="grade" value={grade} onChange={(event) => setGrade(event.target.value)} required>
      <option value="">Select your grade</option>
      {[9, 10, 11, 12].map((value) => <option key={value} value={value}>{value}</option>)}
    </select></label>
    <label>OSIS number<input className={field} name="osis" inputMode="numeric" autoComplete="off" value={osis} onChange={(event) => setOsis(event.target.value)} pattern="[0-9]{9}" title="Enter exactly 9 digits" maxLength={9} required /></label>
    <label>SO number (optional)<input className={field} name="so_number" autoComplete="off" value={so} onChange={(event) => setSo(event.target.value)} maxLength={50} /></label>
    <button disabled={pending} className="min-h-11 rounded-full bg-cream px-4 font-bold text-black disabled:opacity-60">{pending ? "Submitting…" : "Check in as a guest"}</button>
    {state && <p role="alert">{state.message}</p>}
  </form>;
}
