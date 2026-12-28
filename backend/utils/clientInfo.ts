/**
 * Turns a raw User-Agent header into words an admin can use when helping
 * a buyer ("iPhone, iOS 26.6, inside the Facebook app"). Display only:
 * a User-Agent is supplied by the visitor's own browser and can be
 * faked, so nothing may ever be authorised on the strength of it.
 */

import { bucketDeviceType } from './deviceType';

export interface ClientInfo {
  /** 'Phone' | 'Tablet' | 'Computer' | 'Not recorded' */
  device: string;
  /** e.g. 'iPhone', 'Android phone', 'Windows computer' */
  deviceName: string;
  /** e.g. 'iOS 26.6'. null when the header does not say. */
  os: string | null;
  /** The browser, or the app whose built-in browser was used. */
  browser: string;
}

const APPS: [RegExp, string][] = [
  [/\bInstagram\b/i, 'Instagram app'],
  [/FBAN\/Messenger|FB_IAB\/Messenger|MessengerLite/i, 'Messenger app'],
  [/FBAN|FBAV|FB_IAB/i, 'Facebook app'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok app'],
  [/\bWhatsApp\b/i, 'WhatsApp'],
];

const BROWSERS: [RegExp, string][] = [
  [/OPR\/|Opera Mini|OPiOS|OPT\//i, 'Opera'],
  [/SamsungBrowser/i, 'Samsung Internet'],
  [/EdgA?\/|EdgiOS/i, 'Edge'],
  [/FxiOS|Firefox\//i, 'Firefox'],
  [/CriOS|Chrome\//i, 'Chrome'],
  [/Safari\//i, 'Safari'],
];

function firstMatch(userAgent: string, table: [RegExp, string][]): string | null {
  return table.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null;
}

function describeOs(userAgent: string): string | null {
  const ios = userAgent.match(/(?:iPhone|iPad|iPod).*? OS (\d+(?:[._]\d+)?)/);
  if (ios) return `${/iPad/.test(userAgent) ? 'iPadOS' : 'iOS'} ${(ios[1] ?? '').replace('_', '.')}`;
  // Chrome on Android reports a fixed "Android 10; K" to every site for
  // privacy, so that value says nothing about the real version.
  const android = userAgent.match(/Android (\d+(?:\.\d+)?)/);
  if (android) return /Android 10; K\)/.test(userAgent) ? 'Android' : `Android ${android[1]}`;
  if (/Android/.test(userAgent)) return 'Android';
  if (/Windows NT/.test(userAgent)) return 'Windows';
  if (/Mac OS X/.test(userAgent)) return 'macOS';
  if (/CrOS/.test(userAgent)) return 'ChromeOS';
  if (/Linux/.test(userAgent)) return 'Linux';
  return null;
}

export function describeClient(userAgent: string | null): ClientInfo {
  if (!userAgent) return { device: 'Not recorded', deviceName: 'Not recorded', os: null, browser: 'Not recorded' };

  const os = describeOs(userAgent);
  const bucket = bucketDeviceType(userAgent);
  const device = bucket === 'tablet' ? 'Tablet' : bucket === 'mobile' ? 'Phone' : bucket === 'desktop' ? 'Computer' : 'Other';

  let deviceName = device;
  if (/iPhone/.test(userAgent)) deviceName = 'iPhone';
  else if (/iPad/.test(userAgent)) deviceName = 'iPad';
  else if (/Android/.test(userAgent)) deviceName = device === 'Tablet' ? 'Android tablet' : 'Android phone';
  else if (device === 'Computer' && os) deviceName = os === 'macOS' ? 'Mac' : `${os} computer`;

  return { device, deviceName, os, browser: firstMatch(userAgent, APPS) ?? firstMatch(userAgent, BROWSERS) ?? 'Other browser' };
}

/** 'GH' -> 'Ghana'. Falls back to the code itself. 'T1' (Tor) and 'XX' are Cloudflare's own non-country codes. */
export function countryName(code: string | null): string | null {
  if (!code || code === 'XX') return null;
  if (code === 'T1') return 'Hidden (Tor)';
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** 'Kumasi, Ghana'. null when nothing was recorded. */
export function describeLocation(country: string | null, city: string | null): string | null {
  const parts = [city, countryName(country)].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(', ') : null;
}
