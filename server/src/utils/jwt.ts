import crypto from 'crypto';
import { config } from '../config';

function base64UrlEncode(data: Buffer): string {
  return data.toString('base64url').replace(/=+$/, '');
}

function base64UrlDecode(data: string): Buffer {
  const padding = '='.repeat((-data.length % 4 + 4) % 4);
  return Buffer.from(data + padding, 'base64url');
}

export interface JwtPayload {
  sub: number;
  role?: 'user' | 'admin';
  exp: number;
}

export function createAccessToken(userId: number, role: 'user' | 'admin' = 'user'): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    sub: userId,
    role,
    exp: Math.floor(Date.now() / 1000) + config.jwt.expireDays * 24 * 60 * 60,
  };

  const headerPart = base64UrlEncode(Buffer.from(JSON.stringify(header)));
  const payloadPart = base64UrlEncode(Buffer.from(JSON.stringify(payload)));

  const signature = crypto
    .createHmac('sha256', config.jwt.secret)
    .update(`${headerPart}.${payloadPart}`)
    .digest();

  return `${headerPart}.${payloadPart}.${base64UrlEncode(signature)}`;
}

export function decodeAccessToken(token: string): JwtPayload {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token');
  }

  const [headerPart, payloadPart, signaturePart] = parts;

  const expectedSignature = crypto
    .createHmac('sha256', config.jwt.secret)
    .update(`${headerPart}.${payloadPart}`)
    .digest();

  const expectedSigEncoded = base64UrlEncode(expectedSignature);

  if (expectedSigEncoded !== signaturePart) {
    throw new Error('Invalid token');
  }

  const payload: JwtPayload = JSON.parse(base64UrlDecode(payloadPart).toString('utf8'));

  if (payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('Token expired');
  }

  return payload;
}