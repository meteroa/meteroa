import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import { errorHandler } from './middleware/error';
import { idempotencyMiddleware } from './middleware/idempotency';
import { requestLogger } from './middleware/request-logger';
import { swaggerSpec } from './docs/swagger';
import routes from './routes';

import path from 'path';

const app = express();

const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(
  cors({
    origin: corsOrigin === '*' ? true : corsOrigin.split(','),
    // 本应用使用 Bearer Token 而非 Cookie，无需 credentials；origin='*' 时开启会被浏览器拒绝
    credentials: false,
  })
);
app.use(requestLogger);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

const uploadsDir = path.resolve(process.cwd(), 'uploads');
const staticUploadOptions = {
  dotfiles: 'deny' as const,
  index: false,
  setHeaders: (res: express.Response) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
};
app.use('/uploads', express.static(uploadsDir, staticUploadOptions));
app.use('/api/uploads', express.static(uploadsDir, staticUploadOptions));
app.set('etag', false);

// 业务 API 全局禁用客户端与代理/CDN 缓存，保障管理数据实时强一致性
app.use(config.apiPrefix, (_req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.set('Surrogate-Control', 'no-store');
  next();
});

app.use(config.apiPrefix, idempotencyMiddleware);
app.use(config.apiPrefix, routes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: config.appName, version: config.appVersion });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(errorHandler);

export default app;