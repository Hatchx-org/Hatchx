export function parseGuestCheckIn(form: FormData) {
  const code = String(form.get("code") ?? "");
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const grade = String(form.get("grade") ?? "");
  if (!/^[A-Z0-9]{8}$/.test(code) || name.length < 2 || name.length > 100 || !/^(9|10|11|12)$/.test(grade) || form.get("website")) {
    return null;
  }
  return { p_code: code, p_name: name, p_grade: Number(grade) };
}
