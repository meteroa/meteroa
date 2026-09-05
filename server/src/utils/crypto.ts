import crypto from 'crypto';
import { config } from '../config';

// 由 VAULT_KEY 派生 AES-256-GCM 密钥（sha256 → 32 字节）
function getKey(): Buffer {
  return crypto.createHash('sha256').update(config.vault.key).digest();
}

export interface EncryptedSecret {
  encryptedValue: string; // 密文 (base64)
  iv: string;             // 初始向量 (base64)
  authTag: string;        // GCM 认证标签 (base64)
}

export function encryptSecret(plain: string): EncryptedSecret {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return {
    encryptedValue: enc.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
  };
}

export function decryptSecret(encryptedValue: string, iv: string, authTag: string): string {
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, 'base64')),
    decipher.final(),
  ]);
  return dec.toString('utf8');
}
