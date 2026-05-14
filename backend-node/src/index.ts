import { prisma } from './lib/prisma';
import app from './app';
import { config } from './config';
import { seedDefaultCategories } from './scripts/seed';
import { logger } from './utils/logger';

async function bootstrap() {
  try {
    await prisma.$connect();
    logger.info('Database connected');

    await seedDefaultCategories();

    app.listen(config.port, () => {
      logger.info(`${config.appName} v${config.appVersion} listening on port ${config.port}`);
      logger.info(`API prefix: ${config.apiPrefix}`);
      logger.info(`Health check: http://localhost:${config.port}/health`);
    });
  } catch (err) {
    logger.fatal('Failed to start server');
    logger.fatal(err);
    process.exit(1);
  }
}

bootstrap();

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});