import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import { errorHandler } from './middleware/error';
import { requestLogger } from './middleware/request-logger';
import { swaggerSpec } from './docs/swagger';
import routes from './routes';

const app = express();

app.use(
  cors({
    origin: '*',
    credentials: true,
  })
);
app.use(requestLogger);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));
app.set('etag', false);

// 业务 API 全局禁用客户端与代理/CDN 缓存，保障管理数据实时强一致性
app.use(config.apiPrefix, (_req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.set('Surrogate-Control', 'no-store');
  next();
});

app.use(config.apiPrefix, routes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: config.appName, version: config.appVersion });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(errorHandler);

export default app;