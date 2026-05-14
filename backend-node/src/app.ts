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

app.use(config.apiPrefix, routes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: config.appName, version: config.appVersion });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use(errorHandler);

export default app;