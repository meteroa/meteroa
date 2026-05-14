import { describe, it, expect } from 'vitest';
import { maskPhone } from '../../utils/phone';

describe('phone utils', () => {
  describe('maskPhone', () => {
    it('should mask middle digits of phone number', () => {
      // 11位电话：前3 + (11-6=5个*) + 后3
      expect(maskPhone('13800138000')).toBe('138*****000');
    });

    it('should return as-is for short phone numbers (<=6)', () => {
      expect(maskPhone('123456')).toBe('123456');
    });

    it('should handle phone with different lengths', () => {
      // 10位电话：前3 + (10-6=4个*) + 后3
      expect(maskPhone('1234567890')).toBe('123****890');
    });
  });
});