/**
 * Meta Conversions API PII hashing — Version 5.0 (Customer
 * Acquisition Phase 1, Phase 9 Privacy). Meta requires every
 * `user_data` identifier (email, phone) sent to CAPI to be SHA-256
 * hashed, lowercased and trimmed first — see Meta's own Conversions
 * API documentation. Uses Web Crypto (`crypto.subtle`), the exact
 * same native API `backend/utils/mediaValidation.ts`'s `hashBytes()`
 * and `backend/utils/passwordHash.ts` already rely on — no new
 * dependency, no third-party hashing library.
 */

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Meta's documented normalization for an email identifier: lowercase, trimmed, then SHA-256 hex. Returns null for an absent/empty email — never hashes an empty string, which would produce a real but meaningless hash Meta could still attempt to match against. */
export async function hashEmail(email: string | null | undefined): Promise<string | null> {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return null;
  return sha256Hex(normalized);
}

/**
 * Meta's `external_id` field only recommends hashing (unlike em/ph,
 * which require it) — hashed anyway here, matching this project's own
 * existing privacy discipline of never sending a raw internal
 * identifier to a third party when a hash serves the same matching
 * purpose. Takes this project's own numeric `customers.id`, never a
 * client-supplied value, so a stable hash always refers to the same
 * real, already-provisioned customer.
 */
export async function hashExternalId(customerId: number | null | undefined): Promise<string | null> {
  if (customerId === null || customerId === undefined) return null;
  return sha256Hex(String(customerId));
}

/**
 * Meta's documented normalization for a phone identifier: digits only,
 * including the country code, no leading "+" or zeros, then SHA-256
 * hex. Ghanaian local numbers ("024 123 4567", 10 digits with a
 * leading 0, or 9 digits without it) get Ghana's 233 country code;
 * "+233…"/"00233…"/"233…" forms are kept as-is minus the prefix.
 * Anything that doesn't look like a real phone number (fewer than 9
 * digits) returns null rather than a meaningless hash.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith('0')) digits = '233' + digits.slice(1);
  else if (digits.length === 9 && !digits.startsWith('0')) digits = '233' + digits;
  digits = digits.replace(/^0+/, '');
  if (digits.length < 9 || digits.length > 15) return null;
  return digits;
}

/** SHA-256 of normalizePhone()'s output; null when there is no usable phone number. */
export async function hashPhone(phone: string | null | undefined): Promise<string | null> {
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  return sha256Hex(normalized);
}
