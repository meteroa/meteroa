import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  appName: process.env.APP_NAME || 'FamilyHub API',
  appVersion: process.env.APP_VERSION || '0.1.0',
  debug: process.env.DEBUG === 'true',
  apiPrefix: process.env.API_PREFIX || '/api',
  databaseUrl: process.env.DATABASE_URL || 'file:../familyhub.db',
  jwt: {
    secret: process.env.JWT_SECRET_KEY || 'change-this-secret-in-production',
    algorithm: 'HS256',
    expireDays: parseInt(process.env.JWT_EXPIRE_DAYS || '7', 10),
  },
  port: parseInt(process.env.PORT || '8000', 10),
};