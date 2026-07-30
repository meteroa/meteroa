import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app';
import { mockPrisma } from '../setup';
import { createAccessToken } from '../../utils/jwt';

describe('User Routes', () => {
  let token: string;
  let userId = 1;

  beforeEach(() => {
    vi.clearAllMocks();
    token = createAccessToken(userId);
  });

  describe('GET /api/user/info', () => {
    it('should return user info', async () => {
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue({
        id: userId,
        phone: '13800138000',
        nickname: 'TestUser',
        status: 1,
        avatar: null,
        currentFamilyId: 10,
        passwordHash: 'hash',
      } as any);

      const res = await request(app)
        .get('/api/user/info')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(200);
      expect(res.body.data.id).toBe(userId);
      expect(res.body.data.nickname).toBe('TestUser');
      expect(res.body.data.phone).toBe('138*****000'); // Masked phone
      expect(res.body.data.currentFamilyId).toBe(10);
    });

    it('should reject without token', async () => {
      const res = await request(app).get('/api/user/info');
      expect(res.status).toBe(401);
    });

    it('should return 401 for invalid user', async () => {
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/user/info')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(401);
    });
  });
});
