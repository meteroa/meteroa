import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app';
import { mockPrisma } from '../setup';
import { hashPassword } from '../../utils/password';

describe('Auth Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user', async () => {
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue(null);
      vi.mocked(mockPrisma.user.create).mockResolvedValue({
        id: 1,
        phone: '13800138000',
        passwordHash: 'hash',
        nickname: 'Test',
        avatar: null,
        currentFamilyId: null,
        createdAt: new Date(),
      } as any);

      const res = await request(app)
        .post('/api/auth/register')
        .send({ phone: '13800138000', password: 'test123', nickname: 'Test' });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(200);
      expect(res.body.data.id).toBe(1);
    });

    it('should reject duplicate phone', async () => {
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue({
        id: 1,
        phone: '13800138000',
      } as any);

      const res = await request(app)
        .post('/api/auth/register')
        .send({ phone: '13800138000', password: 'test123', nickname: 'Test' });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe(400);
    });

    it('should reject invalid phone length', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ phone: '123', password: 'test123', nickname: 'Test' });

      expect(res.status).toBe(422);
    });

    it('should reject missing fields', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ phone: '13800138000' });

      expect(res.status).toBe(422);
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with correct credentials', async () => {
      const hashedPassword = hashPassword('test123');
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue({
        id: 1,
        phone: '13800138000',
        passwordHash: hashedPassword,
        nickname: 'Test',
        avatar: null,
        currentFamilyId: null,
      } as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ phone: '13800138000', password: 'test123' });

      expect(res.status).toBe(200);
      expect(res.body.code).toBe(200);
      expect(res.body.data.token).toBeTruthy();
    });

    it('should reject invalid credentials', async () => {
      vi.mocked(mockPrisma.user.findUnique).mockResolvedValue(null);

      const res = await request(app)
        .post('/api/auth/login')
        .send({ phone: '13800138000', password: 'wrong' });

      expect(res.status).toBe(401);
    });

    it('should reject missing fields', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(res.status).toBe(422);
    });
  });
});