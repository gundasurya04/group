export function num(value: unknown, fallback = 0): number {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function maskDisplayName(fullName: string, revealFull: boolean): string {
  const clean = (fullName || "Neighbour").trim();
  if (revealFull) return clean;
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

export function formatAddressSummary(row: {
  community_type?: string | null;
  community_name_input?: string | null;
  apartment_or_house?: string | null;
  flat_number?: string | null;
  locality?: string | null;
  street_line1?: string | null;
  postal_code?: string | null;
}): string | null {
  if (!row || (!row.street_line1 && !row.apartment_or_house && !row.locality)) {
    return null;
  }
  const bits: string[] = [];
  if (row.community_name_input) bits.push(row.community_name_input);
  if (row.apartment_or_house) bits.push(row.apartment_or_house);
  if (row.flat_number) bits.push(`Flat ${row.flat_number}`);
  if (row.locality) bits.push(row.locality);
  if (row.street_line1) bits.push(row.street_line1);
  if (row.postal_code) bits.push(row.postal_code);
  return bits.join(", ");
}

export function randomToken(prefix: string, len = 6): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < len; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${code}`;
}
