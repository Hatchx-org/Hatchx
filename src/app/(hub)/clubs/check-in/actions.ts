"use server";

import { createServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getCurrentUser } from "@/lib/auth";
import { parseGuestCheckIn } from "@/lib/guest-check-in";

export type CheckInState = { ok: boolean; message: string; activity?: string | null; clubSlug?: string | null } | null;

export async function guestCheckIn(_previous: CheckInState, formData: FormData): Promise<CheckInState> {
  const input = parseGuestCheckIn(formData);
  if (!input) {
    return { ok: false, message: "Enter your name, grade, and 9-digit OSIS number. SO number is optional." };
  }
  const db = await createServerClient();
  const { data, error } = await db.rpc("submit_guest_check_in", input);
  if (!error && data === "accepted") return { ok: true, message: "Guest check-in received. Your attendance is unverified." };
  if (data === "busy") return { ok: false, message: "This session is receiving many check-ins. Wait a minute and try again." };
  return { ok: false, message: "Guest check-in is unavailable. Ask your organizer to confirm the session is open." };
}

export async function checkIn(_previous: CheckInState, formData: FormData): Promise<CheckInState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Sign in with your student account before checking in." };
  if (!isSupabaseConfigured()) return { ok: false, message: "Check-in is not available yet." };
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const comments = String(formData.get("comments") ?? "").trim();
  if (!/^[A-Z0-9]{8}$/.test(code)) return { ok: false, message: "Enter the 8-character code shown by your Club organizer." };
  if (comments.length > 1000) return { ok: false, message: "Comments must be 1,000 characters or fewer." };
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("check_in_to_club", { p_code: code, p_comments: comments || null });
  const result = data?.[0];
  if (error || !result) return { ok: false, message: "Check-in could not be completed. Please ask the organizer to verify the code." };
  return { ok: ["checked_in", "already_checked_in"].includes(result.result), message: result.message, activity: result.session_label, clubSlug: result.club_slug };
}
