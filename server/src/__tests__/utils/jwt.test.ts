import { describe, it, expect } from 'vitest';
import { createAccessToken, decodeAccessToken } from '../../utils/jwt';

describe('jwt utils', () => {
  describe('createAccessToken', () => {
    it('should create JWT token', () => {
      const token = createAccessToken(1);
      expect(token).toBeTruthy();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });

    it('should create different tokens for different user ids', () => {
      const token1 = createAccessToken(1);
      const token2 = createAccessToken(2);
      expect(token1).not.toBe(token2);
    });
  });

  describe('decodeAccessToken', () => {
    it('should decode valid token', () => {
      const token = createAccessToken(1);
      const payload = decodeAccessToken(token);
      expect(payload).toBeTruthy();
      expect(payload.sub).toBe(1);
      expect(payload.exp).toBeTruthy();
    });

    it('should throw for invalid token', () => {
      expect(() => decodeAccessToken('invalid.token.here')).toThrow('Invalid token');
    });

    it('should throw for empty token', () => {
      expect(() => decodeAccessToken('')).toThrow('Invalid token');
    });
  });
});