import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app';
import { mockPrisma } from '../setup';
import { createAccessToken } from '../../utils/jwt';

describe('Family Routes', () => {
  let token: string;
  let userId = 1;

  beforeEach(() => {
    vi.clearAllMocks();
    token = createAccessToken(userId);
    
    // Mock valid user for auth middleware
    vi.mocked(mockPrisma.user.findUnique).mockResolvedValue({
      id: userId,
      phone: '13800138000',
      nickname: 'TestUser',
      status: 1,
      currentFamilyId: 10,
    } as any);
  });

  describe('POST /api/family', () => {
    it('should create a new family', async () => {
      vi.mocked(mockPrisma.familyGroup.create).mockResolvedValue({
        id: 10,
        name: 'My Family',
        ownerId: userId,
        inviteCode: 'ABCDEF',
      } as any);

      const res = await request(app)
        .post('/api/family')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'My Family' });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(200);
      expect(res.body.data.id).toBe(10);
      expect(typeof res.body.data.inviteCode).toBe('string');
      expect(mockPrisma.familyMember.create).toHaveBeenCalled();
      expect(mockPrisma.user.update).toHaveBeenCalled();
    });

    it('should reject invalid family name', async () => {
      const res = await request(app)
        .post('/api/family')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: '' });

      expect(res.status).toBe(422);
    });
  });

  describe('GET /api/family', () => {
    it('should return current family details', async () => {
      vi.mocked(mockPrisma.familyGroup.findUnique).mockResolvedValue({
        id: 10,
        name: 'My Family',
        ownerId: userId,
        inviteCode: 'ABCDEF',
      } as any);

      vi.mocked(mockPrisma.familyMember.findMany).mockResolvedValue([
        {
          id: 1,
          familyId: 10,
          userId: userId,
          role: 1,
          joinedAt: new Date(),
          user: { id: userId, nickname: 'TestUser', phone: '13800138000' }
        }
      ] as any);

      const res = await request(app)
        .get('/api/family')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(200);
      expect(res.body.data.id).toBe(10);
      expect(res.body.data.members).toHaveLength(1);
    });

    it('should return 400 if no current family', async () => {
      // User without current family
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue({
        id: userId,
        phone: '13800138000',
        nickname: 'TestUser',
        status: 1,
        currentFamilyId: null,
      } as any);

      const res = await request(app)
        .get('/api/family')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
    });
  });
});
