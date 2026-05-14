import express from 'express';
import cors from 'cors';
import { config } from './config';
import { errorHandler } from './middleware/error';
import routes from './routes';

const app = express();

app.use(
  cors({
    origin: '*',
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(config.apiPrefix, routes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: config.appName, version: config.appVersion });
});

app.use(errorHandler);

export default app;