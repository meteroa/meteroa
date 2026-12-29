import { prisma, initSqlitePragmas, repairLiteralTimestamps } from './lib/prisma';
import app from './app';
import { config } from './config';
import { seedDefaultCategories } from './scripts/seed';
import { hashPassword } from './utils/password';
import { logger } from './utils/logger';

async function seedDefaultAdmin() {
  const count = await prisma.adminUser.count();
  if (count > 0) return;
  await prisma.adminUser.create({
    data: {
      username: config.admin.username,
      passwordHash: hashPassword(config.admin.password),
      nickname: '管理员',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  });
  logger.info(`Default admin created: ${config.admin.username}`);
}

async function seedAiConfig() {
  const row = await prisma.aiConfig.findFirst();
  if (row) return;
  await prisma.aiConfig.create({
    data: {
      baseUrl: config.ai.baseUrl,
      apiKey: config.ai.apiKey,
      model: config.ai.model,
      updatedAt: new Date().toISOString(),
    },
  });
  logger.info('Default AI config seeded');
}

async function bootstrap() {
  try {
    await prisma.$connect();
    await initSqlitePragmas();
    await repairLiteralTimestamps();
    logger.info('Database connected');

    await seedDefaultCategories();
    await seedDefaultAdmin();
    await seedAiConfig();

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