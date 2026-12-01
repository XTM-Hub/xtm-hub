import { describe, expect, it } from 'vitest';
import {
  extractDomain,
  isValidEmail,
  normalizeEmails,
  parseEmail,
} from './verify-email.util';

const MALFORMED_OR_SPOOFED_EMAILS = [
  '@acme.example@attacker.example',
  'x..@acme.example',
  '@acme.example',
  'a@attacker.example#@acme.example',
  'a@acme.example@attacker.example',
  'a@@acme.example',
  '.a@acme.example',
  'a.@acme.example',
  'a@acme.example\u0000',
  'a%00@acme.example',
  'a@acme.example%00',
  'a@acme.example\n',
  'a b@acme.example',
  'a@acme .example',
  'a@acme..example',
  'a@-acme.example',
  'a@acme.example.',
  'a@acme',
  'a@\u0430cme.example',
  '\u0430@acme.example',
  'a@acme.exampl\u0435',
  'a@ａcme.example',
  'a@acme_example.com',
  // Characters a URL host parser would drop or reinterpret
  'a@acme%2eexample',
  'a@acme.example/attacker',
  'a@acme.example#attacker',
  'a@acme.example?attacker',
  'a@acme.example:80',
  'a@acme.example\\attacker',
  'a@user:pass@acme.example',
];

// Domains that never name an organization, whatever the local part is
const INVALID_DOMAINS = [
  'acme',
  'acme.example.',
  'acme..example',
  '-acme.example',
  'acme.example%00',
  'acme%2eexample',
  'acme.example/attacker',
  'acme.example#attacker',
  'acme.example:80',
  'acme_example.com',
  '\u0430cme.example',
  'acme.exampl\u0435',
  '',
];

describe('verify-email.util', () => {
  describe('extractDomain', () => {
    it.each`
      email                    | expected
      ${'user@example.com'}    | ${'example.com'}
      ${'admin@filigran.io'}   | ${'filigran.io'}
      ${'test@sub.domain.org'} | ${'sub.domain.org'}
      ${'user@gmail.com'}      | ${'gmail.com'}
    `('should extract "$expected" from "$email"', ({ email, expected }) => {
      expect(extractDomain(email)).toBe(expected);
    });

    it('should return undefined for email without @', () => {
      expect(extractDomain('invalid')).toBeUndefined();
    });

    it('should lowercase the domain', () => {
      expect(extractDomain('a@ACME.example')).toBe('acme.example');
    });

    it('should keep a punycode top-level domain', () => {
      expect(extractDomain('a@example.xn--p1ai')).toBe('example.xn--p1ai');
    });

    it('should take the domain after the last @', () => {
      expect(extractDomain('a@attacker.example@acme.example')).toBe(
        'acme.example'
      );
    });

    it.each(['a&b@corp.com', 'x..@acme.example', '@acme.example'])(
      'should stay lenient on the local part of %j, so an address vouched for by an identity provider keeps signing in',
      (email) => {
        expect(extractDomain(email)).toBeDefined();
      }
    );

    it.each(INVALID_DOMAINS)(
      'should return undefined for the domain %j',
      (domain) => {
        expect(extractDomain(`a@${domain}`)).toBeUndefined();
      }
    );
  });

  describe('parseEmail', () => {
    it('should split a valid address and normalize the domain', () => {
      expect(parseEmail('First.Last+tag@ACME.example')).toEqual({
        localPart: 'First.Last+tag',
        domain: 'acme.example',
      });
    });

    it.each(['a@xn--cme-5cd.example', 'a@example.xn--p1ai'])(
      'should keep the punycode domain of %j as it is',
      (email) => {
        expect(parseEmail(email)?.domain).toBe(email.split('@')[1]);
      }
    );

    it.each(MALFORMED_OR_SPOOFED_EMAILS)('should refuse %j', (email) => {
      expect(parseEmail(email)).toBeUndefined();
    });

    it('should refuse an address longer than 254 characters', () => {
      expect(parseEmail(`${'a'.repeat(250)}@acme.example`)).toBeUndefined();
    });
  });

  describe('isValidEmail', () => {
    it.each`
      email                      | expected
      ${'user@example.com'}      | ${true}
      ${'admin@filigran.io'}     | ${true}
      ${'first.last@domain.org'} | ${true}
      ${'user+tag@example.com'}  | ${true}
      ${'a@ACME.example'}        | ${true}
      ${'a@example.xn--p1ai'}    | ${true}
    `('should validate "$email" as valid', ({ email, expected }) => {
      expect(isValidEmail(email)).toBe(expected);
    });

    it.each`
      email                 | expected
      ${''}                 | ${false}
      ${'invalid'}          | ${false}
      ${'@domain.com'}      | ${false}
      ${'user@'}            | ${false}
      ${'user@.com'}        | ${false}
      ${'user @domain.com'} | ${false}
    `('should validate "$email" as invalid', ({ email, expected }) => {
      expect(isValidEmail(email)).toBe(expected);
    });
  });

  describe('isValidEmail on spoofed addresses', () => {
    it.each(MALFORMED_OR_SPOOFED_EMAILS)('should refuse %j', (email) => {
      expect(isValidEmail(email)).toBe(false);
    });
  });

  describe('normalizeEmails', () => {
    it.each([
      { emails: [], expected: [] },
      { emails: [' user@example.com '], expected: ['user@example.com'] },
      {
        emails: ['user@example.com', ' user@example.com '],
        expected: ['user@example.com'],
      },
      { emails: ['', '   ', 'a@example.com'], expected: ['a@example.com'] },
      {
        emails: ['a@example.com', 'b@example.com'],
        expected: ['a@example.com', 'b@example.com'],
      },
    ])('should return $expected when given $emails', ({ emails, expected }) => {
      expect(normalizeEmails(emails)).toEqual(expected);
    });
  });
});
