import cron from 'node-cron';
import logger from '../utils/logger.js';
import { runDailyPipeline } from './dailyPipeline.js';

export interface ScheduleConfig {
  cronExpression: string;
  name: string;
  enabled: boolean;
}

export class PipelineScheduler {
  private tasks: Map<string, cron.ScheduledTask> = new Map();
  private isRunning: boolean = false;

  constructor() {
    this.setupDefaultSchedules();
  }

  private setupDefaultSchedules() {
    // Daily video generation at 2 AM
    this.scheduleTask('daily-pipeline', '0 2 * * *', 'Daily Video Generation', () => {
      this.runDailyPipeline();
    });

    // Hourly analytics update at :00 past every hour
    this.scheduleTask('hourly-analytics', '0 * * * *', 'Hourly Analytics Update', () => {
      this.runAnalyticsUpdate();
    });

    // Weekly cleanup every Sunday at 3 AM
    this.scheduleTask('weekly-cleanup', '0 3 * * 0', 'Weekly Cleanup', () => {
      this.runCleanup();
    });
  }

  scheduleTask(
    id: string,
    cronExpression: string,
    name: string,
    callback: () => Promise<void>
  ): void {
    try {
      if (this.tasks.has(id)) {
        this.tasks.get(id)?.stop();
        this.tasks.delete(id);
      }

      const task = cron.schedule(cronExpression, async () => {
        logger.info({ taskId: id, taskName: name }, `🕒 Scheduled task started`);
        try {
          await callback();
          logger.info({ taskId: id, taskName: name }, `✅ Scheduled task completed`);
        } catch (err) {
          logger.error({ taskId: id, taskName: name, err }, `❌ Scheduled task failed`);
        }
      });

      this.tasks.set(id, task);
      logger.info({ taskId: id, cronExpression, taskName: name }, 'Scheduled task registered');
    } catch (err) {
      logger.error({ err, cronExpression }, 'Error scheduling task');
      throw err;
    }
  }

  start(): void {
    if (this.isRunning) {
      logger.warn('Scheduler already running');
      return;
    }

    logger.info('🚀 Starting pipeline scheduler');
    this.isRunning = true;

    // Log all scheduled tasks
    for (const [id, task] of this.tasks.entries()) {
      logger.info({ taskId: id, status: task.status }, 'Task status');
    }
  }

  stop(): void {
    if (!this.isRunning) {
      logger.warn('Scheduler not running');
      return;
    }

    logger.info('⏹️ Stopping pipeline scheduler');

    for (const task of this.tasks.values()) {
      task.stop();
    }

    this.isRunning = false;
  }

  private async runDailyPipeline(): Promise<void> {
    try {
      const results = await runDailyPipeline();
      logger.info(
        {
          total: results.length,
          successful: results.filter(r => r.status === 'success').length,
          failed: results.filter(r => r.status === 'failed').length,
        },
        'Daily pipeline execution summary'
      );
    } catch (err) {
      logger.error({ err }, 'Daily pipeline failed');
      throw err;
    }
  }

  private async runAnalyticsUpdate(): Promise<void> {
    logger.info('Updating analytics data');
    // TODO: Implement analytics collection
  }

  private async runCleanup(): Promise<void> {
    logger.info('Running cleanup tasks');
    // TODO: Implement cleanup logic
  }

  getScheduledTasks(): Array<{ id: string; status: string }> {
    return Array.from(this.tasks.entries()).map(([id, task]) => ({
      id,
      status: task.status,
    }));
  }

  isSchedulerRunning(): boolean {
    return this.isRunning;
  }
}

// Singleton instance
let scheduler: PipelineScheduler | null = null;

export function getScheduler(): PipelineScheduler {
  if (!scheduler) {
    scheduler = new PipelineScheduler();
  }
  return scheduler;
}

export async function initializeScheduler(): Promise<PipelineScheduler> {
  const scheduler = getScheduler();
  scheduler.start();
  return scheduler;
}
