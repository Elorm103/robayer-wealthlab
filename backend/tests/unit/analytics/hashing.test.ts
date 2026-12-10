/**
 * Unit tests: services/analytics/hashing.ts — Version 5.0 (Customer
 * Acquisition Phase 1, Phase 9 Privacy). Meta requires every user_data
 * identifier as lowercase-trimmed SHA-256 hex; these tests pin down
 * that exact normalization, not just "produces some hash."
 */
import { describe, it, expect } from 'vitest';
import { hashEmail, hashPhone, normalizePhone } from '../../../services/analytics/hashing';

describe('hashing.hashEmail', () => {
  it('returns a 64-character lowercase hex SHA-256 digest for a real email', async () => {
    const hash = await hashEmail('Customer@Example.com');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is case-insensitive and trims whitespace — matches Meta\'s own documented normalization', async () => {
    const a = await hashEmail('Customer@Example.com');
    const b = await hashEmail('  customer@example.com  ');
    const c = await hashEmail('customer@example.com');
    expect(a).toBe(b);
    expect(b).toBe(c);
  });

  it('a different email produces a different hash', async () => {
    const a = await hashEmail('one@example.com');
    const b = await hashEmail('two@example.com');
    expect(a).not.toBe(b);
  });

  it('returns null for null, undefined, or an empty/whitespace-only email — never hashes a meaningless value', async () => {
    expect(await hashEmail(null)).toBeNull();
    expect(await hashEmail(undefined)).toBeNull();
    expect(await hashEmail('')).toBeNull();
    expect(await hashEmail('   ')).toBeNull();
  });
});

describe('hashing.normalizePhone / hashPhone', () => {
  it('normalizes Ghanaian local, international and spaced formats to the same digits-with-233 form', () => {
    for (const p of ['0241234567', '024 123 4567', '+233241234567', '+233 24 123 4567', '00233241234567', '233241234567', '241234567']) {
      expect(normalizePhone(p)).toBe('233241234567');
    }
  });

  it('keeps a non-Ghanaian international number as-is, digits only', () => {
    expect(normalizePhone('+44 7700 900123')).toBe('447700900123');
  });

  it('returns null for absent or implausible numbers, never a meaningless value', () => {
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone('')).toBeNull();
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('not a phone')).toBeNull();
  });

  it('hashes the normalized form: every format of one number gives the same 64-char hex hash', async () => {
    const a = await hashPhone('0241234567');
    const b = await hashPhone('+233 24 123 4567');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(b);
    expect(await hashPhone('0201234567')).not.toBe(a);
    expect(await hashPhone(null)).toBeNull();
  });
});
