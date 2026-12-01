import z from 'zod';

// Printable ASCII only: control characters (a NUL byte), spaces and non-ASCII look-alikes are refused.
// A non-ASCII domain has to be given in its punycode form (`xn--...`).
const PRINTABLE_ASCII = /^[\x21-\x7e]+$/;
const DOMAIN_LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_DOMAIN_LENGTH = 253;

// Zod checks the local part only: its domain pattern refuses punycode top-level domains (`xn--p1ai`), so the domain
// is checked by `normalizeDomain` and replaced by a placeholder here. Zod refuses an empty local part, a leading or
// trailing dot and `..`.
const LOCAL_PART_PLACEHOLDER_DOMAIN = 'example.com';
const localPartSchema = z.string().email();

/**
 * The domain exactly as it is compared with an organization domain: lowercased, made of valid labels, at least two
 * of them. Nothing else is accepted, so no character can be reinterpreted (a URL delimiter, a percent escape).
 */
const normalizeDomain = (rawDomain: string): string | undefined => {
  const domain = rawDomain.toLowerCase();
  if (
    !PRINTABLE_ASCII.test(domain) ||
    domain.length > MAX_DOMAIN_LENGTH ||
    !domain.split('.').every((label) => DOMAIN_LABEL.test(label)) ||
    !domain.includes('.')
  ) {
    return undefined;
  }
  return domain;
};

/**
 * Strict e-mail parsing, for the addresses a user is created or attached to an organization with: exactly one `@`,
 * a valid local part, printable ASCII only and a normalized domain.
 */
export const parseEmail = (
  email: string
): { localPart: string; domain: string } | undefined => {
  if (email.length > MAX_EMAIL_LENGTH || !PRINTABLE_ASCII.test(email)) {
    return undefined;
  }

  const parts = email.split('@');
  if (parts.length !== 2) return undefined;

  const [localPart = '', rawDomain = ''] = parts;
  const domain = normalizeDomain(rawDomain);
  if (
    !domain ||
    !localPartSchema.safeParse(`${localPart}@${LOCAL_PART_PLACEHOLDER_DOMAIN}`)
      .success
  ) {
    return undefined;
  }

  return { localPart, domain };
};

export const isValidEmail = (email: string): boolean =>
  parseEmail(email) !== undefined;

/**
 * The domain after the last `@`, lowercased. Lenient on the local part on purpose: an address an identity provider
 * vouches for must keep signing in. Use `isValidEmail` before adding a user to an organization.
 */
export const extractDomain = (email: string): string | undefined => {
  const separatorIndex = email.lastIndexOf('@');
  if (separatorIndex === -1) return undefined;
  return normalizeDomain(email.slice(separatorIndex + 1));
};

export const normalizeEmails = (emails: string[]): string[] => [
  ...new Set(
    emails.map((email) => email.trim()).filter((email) => email.length > 0)
  ),
];
