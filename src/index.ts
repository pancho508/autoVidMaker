import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(path.dirname(__filename));

// Load environment variables
dotenv.config();

import logger from './utils/logger.js';
import { initializeScheduler } from './workflows/scheduler.js';
import { getAnalyticsSnapshot, getPipelinePerformanceMetrics } from './analytics/metricsCollector.js';

logger.info('🚀 Auto Vid Maker - Autonomous YouTube Book Summary System');
logger.info('Initializing...');

async function main() {
  try {
    logger.info('Starting scheduler...');
    const scheduler = await initializeScheduler();
    
    logger.info('System initialized successfully');
    logger.info(`Scheduler running: ${scheduler.isSchedulerRunning()}`);
    logger.info('Tasks:', scheduler.getScheduledTasks());
    
    // Keep process alive
    process.on('SIGINT', () => {
      logger.info('Shutting down gracefully...');
      scheduler.stop();
      process.exit(0);
    });
    
    // Print status info
    logger.info('Press Ctrl+C to stop');
    
    // Optional: show metrics every hour
    setInterval(async () => {
      try {
        const metrics = await getPipelinePerformanceMetrics();
        logger.info({ metrics }, '📊 Pipeline metrics');
      } catch (err) {
        logger.debug({ err }, 'Error fetching metrics');
      }
    }, 3600000); // Every hour
  } catch (err) {
    logger.error({ err }, 'Failed to initialize system');
    process.exit(1);
  }
}

main().catch((err) => {
  logger.error({ err }, 'Unhandled error');
  process.exit(1);
});
