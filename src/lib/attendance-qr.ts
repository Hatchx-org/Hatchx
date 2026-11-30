export function attendanceCodeFromQr(value: string, currentOrigin: string) {
  if (value.length > 2048) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  const allowedOrigins = [currentOrigin, "https://hatchx.org", "https://www.hatchx.org"];
  if (!allowedOrigins.includes(url.origin) || url.username || url.password || url.pathname !== "/clubs/check-in") return null;
  const [code, ...duplicates] = url.searchParams.getAll("code");
  return !duplicates.length && /^[A-Z0-9]{8}$/.test(code ?? "") ? code : null;
}
