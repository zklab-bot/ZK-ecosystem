import axios, { AxiosInstance } from 'axios';
import { workerQueue, aiWorkerQueue } from './job-queue';
import { logger } from './logger';

interface PythonWorkerConfig {
  baseUrl: string;
  timeout: number;
}

interface WorkerStatus {
  id: string;
  status: 'idle' | 'busy' | 'offline';
  lastHeartbeat?: Date;
  currentJob?: string;
}

export class WorkerManager {
  private pythonClient: AxiosInstance;
  private workerStatuses: Map<string, WorkerStatus> = new Map();

  constructor(config?: Partial<PythonWorkerConfig>) {
    const baseUrl = config?.baseUrl || process.env.PYTHON_WORKER_URL || 'http://localhost:8000';
    const timeout = config?.timeout || 30000;

    this.pythonClient = axios.create({
      baseURL: baseUrl,
      timeout,
      headers: { 'Content-Type': 'application/json' },
    });

    logger.info('WorkerManager initialized', { baseUrl });
  }

  /**
   * Dispatch a job to the Node.js BullMQ queue
   */
  async dispatchToQueue(
    type: string,
    data: Record<string, unknown>,
    options?: { priority?: number; delay?: number }
  ): Promise<string> {
    const job = await workerQueue.add(type, data, {
      priority: options?.priority || 1,
      delay: options?.delay,
    });

    logger.info('Job dispatched to queue', { jobId: job.id, type });
    return job.id!;
  }

  /**
   * Dispatch a task to Python AI workers via HTTP
   */
  async dispatchToPython(
    endpoint: string,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    try {
      const response = await this.pythonClient.post(endpoint, payload);
      logger.info('Python worker task dispatched', { endpoint });
      return response.data;
    } catch (error) {
      logger.error('Failed to dispatch to Python worker', {
        endpoint,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Dispatch AI task to the dedicated AI worker queue
   */
  async dispatchAITask(
    taskType: string,
    data: Record<string, unknown>
  ): Promise<string> {
    const job = await aiWorkerQueue.add(taskType, data, {
      priority: 2,
      attempts: 2,
    });

    logger.info('AI task dispatched', { jobId: job.id, taskType });
    return job.id!;
  }

  /**
   * Check health of Python worker service
   */
  async checkPythonHealth(): Promise<boolean> {
    try {
      const response = await this.pythonClient.get('/health', { timeout: 5000 });
      return response.status === 200;
    } catch {
      return false;
    }
  }

  /**
   * Update worker heartbeat status
   */
  updateWorkerHeartbeat(workerId: string): void {
    const existing = this.workerStatuses.get(workerId);
    this.workerStatuses.set(workerId, {
      ...(existing || { id: workerId, status: 'idle' }),
      lastHeartbeat: new Date(),
    });
  }

  /**
   * Get all worker statuses
   */
  getWorkerStatuses(): WorkerStatus[] {
    return Array.from(this.workerStatuses.values());
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(): Promise<{
    workerQueue: { waiting: number; active: number; completed: number; failed: number };
    aiQueue: { waiting: number; active: number; completed: number; failed: number };
  }> {
    const [wWaiting, wActive, wCompleted, wFailed] = await Promise.all([
      workerQueue.getWaitingCount(),
      workerQueue.getActiveCount(),
      workerQueue.getCompletedCount(),
      workerQueue.getFailedCount(),
    ]);

    const [aWaiting, aActive, aCompleted, aFailed] = await Promise.all([
      aiWorkerQueue.getWaitingCount(),
      aiWorkerQueue.getActiveCount(),
      aiWorkerQueue.getCompletedCount(),
      aiWorkerQueue.getFailedCount(),
    ]);

    return {
      workerQueue: {
        waiting: wWaiting,
        active: wActive,
        completed: wCompleted,
        failed: wFailed,
      },
      aiQueue: {
        waiting: aWaiting,
        active: aActive,
        completed: aCompleted,
        failed: aFailed,
      },
    };
  }
}

export const workerManager = new WorkerManager();
