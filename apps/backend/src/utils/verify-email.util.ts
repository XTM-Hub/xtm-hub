import { domainToASCII } from 'node:url';
import z from 'zod';

// Printable ASCII only: control characters (such as a NUL byte), spaces and non-ASCII look-alikes are refused
const PRINTABLE_ASCII = /^[\x21-\x7e]+$/;
const DOMAIN_LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const MAX_EMAIL_LENGTH = 254;

const normalizeDomain = (rawDomain: string): string | undefined => {
  // Strict by design: the IDN/punycode conversion only canonicalises the case, a look-alike never maps onto an ASCII domain
  const domain = domainToASCII(rawDomain.toLowerCase());
  if (!domain || domain.length > 253) return undefined;
  const labels = domain.split('.');
  // At least two labels: a bare host name is never a registered organization domain
  if (labels.length < 2 || !labels.every((label) => DOMAIN_LABEL.test(label))) {
    return undefined;
  }
  return domain;
};

/**
 * Strict e-mail parsing: exactly one `@`, a non-empty local part without `..`, printable ASCII only.
 * The domain is lowercased and normalized so it can be compared by strict equality with an organization domain.
 */
export const parseEmail = (
  email: string
): { localPart: string; domain: string } | undefined => {
  if (
    typeof email !== 'string' ||
    email.length > MAX_EMAIL_LENGTH ||
    !PRINTABLE_ASCII.test(email)
  ) {
    return undefined;
  }

  const parts = email.split('@');
  if (parts.length !== 2) return undefined;

  const [localPart, rawDomain] = parts;
  if (
    !localPart ||
    !rawDomain ||
    localPart.includes('..') ||
    localPart.startsWith('.') ||
    localPart.endsWith('.')
  ) {
    return undefined;
  }

  const domain = normalizeDomain(rawDomain);
  if (!domain) return undefined;

  if (!z.string().email().safeParse(`${localPart}@${domain}`).success) {
    return undefined;
  }

  return { localPart, domain };
};

export const extractDomain = (email: string): string | undefined =>
  parseEmail(email)?.domain;

export const isValidEmail = (email: string): boolean =>
  parseEmail(email) !== undefined;

export const normalizeEmails = (emails: string[]): string[] => [
  ...new Set(
    emails.map((email) => email.trim()).filter((email) => email.length > 0)
  ),
];
