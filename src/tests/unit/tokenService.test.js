'use strict';
const { hashToken } = require('../../src/services/tokenService');

describe('hashToken', () => {
  test('is deterministic', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
  });
  test('does not return the raw token', () => {
    expect(hashToken('abc')).not.toContain('abc');
    expect(hashToken('abc')).toMatch(/^[a-f\d]{64}$/);
  });
  test('different inputs give different hashes', () => {
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});