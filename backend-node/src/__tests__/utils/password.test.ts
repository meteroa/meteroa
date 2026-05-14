import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../../utils/password';

describe('password utils', () => {
  describe('hashPassword', () => {
    it('should return hash in format salt$hash', () => {
      const result = hashPassword('test123');
      // Format: salt$hash (salt=32 hex chars, hash=64 hex chars)
      expect(result).toMatch(/^[0-9a-f]{32}\$[0-9a-f]{64}$/);
    });

    it('should generate different hashes for same password', () => {
      const hash1 = hashPassword('test123');
      const hash2 = hashPassword('test123');
      expect(hash1).not.toBe(hash2);
    });
  });

  describe('verifyPassword', () => {
    it('should return true for correct password', () => {
      const hash = hashPassword('test123');
      expect(verifyPassword('test123', hash)).toBe(true);
    });

    it('should return false for incorrect password', () => {
      const hash = hashPassword('test123');
      expect(verifyPassword('wrong', hash)).toBe(false);
    });

    it('should return false for invalid hash format', () => {
      expect(verifyPassword('test123', 'invalid')).toBe(false);
    });
  });
});