import { Queue, Worker, QueueEvents } from 'bullmq';
import Redis from 'ioredis';
import { logger } from './logger';

const connection = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
});

connection.on('error', (err) => {
  logger.error('Redis connection error:', { error: err.message });
});

connection.on('connect', () => {
  logger.info('Redis connected');
});

// Queue for worker executions (Google Maps discovery, etc.)
export const workerQueue = new Queue('worker-execution', {
  connection,
  defaultJobOptions: {
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
  },
});

// Queue for AI worker tasks (Python bridge)
export const aiWorkerQueue = new Queue('ai-worker-tasks', {
  connection,
  defaultJobOptions: {
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
    attempts: 2,
    backoff: { type: 'exponential', delay: 5000 },
  },
});

// Queue for email tasks
export const emailQueue = new Queue('email-tasks', {
  connection,
  defaultJobOptions: {
    removeOnComplete: { count: 200 },
    removeOnFail: { count: 100 },
    attempts: 3,
    backoff: { type: 'exponential', delay: 3000 },
  },
});

let workerExecutionWorker: Worker;
let emailWorkerInstance: Worker;

export async function initializeQueues(): Promise<void> {
  // Worker execution processor
  workerExecutionWorker = new Worker(
    'worker-execution',
    async (job) => {
      logger.info(`Processing worker-execution job: ${job.id}`, {
        executionId: job.data.executionId,
        type: job.data.type,
      });

      switch (job.data.type) {
        case 'DISCOVERY': {
          const { executeZKHunter } = await import('../workers/discovery.worker');
          return await executeZKHunter(job.data.executionId, job.data.config);
        }
        default:
          throw new Error(`Unknown worker type: ${job.data.type}`);
      }
    },
    {
      connection,
      concurrency: 5,
      limiter: { max: 10, duration: 60000 },
    }
  );

  workerExecutionWorker.on('completed', (job) => {
    logger.info(`Job ${job.id} completed`, { returnValue: job.returnvalue });
  });

  workerExecutionWorker.on('failed', (job, err) => {
    logger.error(`Job ${job?.id} failed:`, { error: err.message, stack: err.stack });
  });

  workerExecutionWorker.on('stalled', (jobId) => {
    logger.warn(`Job ${jobId} stalled`);
  });

  // Email worker processor
  emailWorkerInstance = new Worker(
    'email-tasks',
    async (job) => {
      logger.info(`Processing email job: ${job.id}`);
      const { processEmailJob } = await import('../workers/email.worker');
      return await processEmailJob(job.data);
    },
    {
      connection,
      concurrency: 3,
      limiter: { max: 20, duration: 60000 },
    }
  );

  emailWorkerInstance.on('completed', (job) => {
    logger.info(`Email job ${job.id} completed`);
  });

  emailWorkerInstance.on('failed', (job, err) => {
    logger.error(`Email job ${job?.id} failed:`, { error: err.message });
  });

  // Queue events for monitoring
  const workerQueueEvents = new QueueEvents('worker-execution', { connection });
  workerQueueEvents.on('waiting', ({ jobId }) => {
    logger.debug(`Job ${jobId} waiting`);
  });

  logger.info('All job queues initialized');
}

export async function shutdownQueues(): Promise<void> {
  await workerExecutionWorker?.close();
  await emailWorkerInstance?.close();
  await workerQueue.close();
  await aiWorkerQueue.close();
  await emailQueue.close();
  await connection.quit();
  logger.info('All queues shut down');
}
