export function parseGuestCheckIn(form: FormData) {
  const code = String(form.get("code") ?? "");
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const grade = String(form.get("grade") ?? "");
  const osis = String(form.get("osis") ?? "").trim();
  const so = String(form.get("so_number") ?? "").trim();
  if (!/^[A-Z0-9]{8}$/.test(code) || name.length < 2 || name.length > 100 || !/^(9|10|11|12)$/.test(grade) || form.get("website")) {
    return null;
  }
  if (!/^[0-9]{9}$/.test(osis) || so.length > 50 || /[\u0000-\u001f\u007f]/.test(so)) return null;
  return { p_code: code, p_name: name, p_grade: Number(grade), p_osis_number: osis, p_so_number: so || null };
}
