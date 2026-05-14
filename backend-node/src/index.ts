import { PrismaClient } from '@prisma/client';
import app from './app';
import { config } from './config';
import { seedDefaultCategories } from './scripts/seed';

const prisma = new PrismaClient();

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log('Database connected.');

    await seedDefaultCategories();

    app.listen(config.port, () => {
      console.log(`${config.appName} v${config.appVersion} listening on port ${config.port}`);
      console.log(`API prefix: ${config.apiPrefix}`);
      console.log(`Health check: http://localhost:${config.port}/health`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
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