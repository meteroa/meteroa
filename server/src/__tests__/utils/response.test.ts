import { describe, it, expect } from 'vitest';
import { success, error } from '../../utils/response';

describe('response utils', () => {
  describe('success', () => {
    it('should return success response with data', () => {
      const result = success({ id: 1 });
      expect(result).toEqual({
        code: 200,
        msg: 'ok',
        data: { id: 1 },
      });
    });

    it('should return success response with null data', () => {
      const result = success(null);
      expect(result).toEqual({
        code: 200,
        msg: 'ok',
        data: null,
      });
    });

    it('should return success response with array', () => {
      const result = success([1, 2, 3]);
      expect(result).toEqual({
        code: 200,
        msg: 'ok',
        data: [1, 2, 3],
      });
    });
  });

  describe('error', () => {
    it('should return error response', () => {
      const result = error(400, 'Bad request');
      expect(result).toEqual({
        code: 400,
        msg: 'Bad request',
        data: null,
      });
    });

    it('should return error response with different codes', () => {
      const result = error(500, 'Internal error');
      expect(result).toEqual({
        code: 500,
        msg: 'Internal error',
        data: null,
      });
    });
  });
});