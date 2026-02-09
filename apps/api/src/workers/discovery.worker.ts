import { prisma } from '@zk/database';
import { googleMapsService } from '../services/maps/google-maps.service';
import { pdfGeneratorService } from '../services/pdf/pdf-generator.service';
import { gmailService } from '../services/email/gmail.service';
import { emitExecutionUpdate } from '../core/websocket';
import { logger } from '../core/logger';
import { chunk, sleep } from '../utils/helpers';

interface DiscoveryConfig {
  query: string;
  location: string;
  radius?: number;
  maxResults?: number;
  enrichDetails?: boolean;
  generateReport?: boolean;
  notifyEmail?: string;
}

export async function executeZKHunter(
  executionId: string,
  config: DiscoveryConfig
): Promise<{ leadsCount: number; enriched: number }> {
  logger.info('ZK Hunter discovery started', { executionId, config });

  try {
    // Mark as running
    await prisma.execution.update({
      where: { id: executionId },
      data: { status: 'RUNNING', startedAt: new Date() },
    });

    emitExecutionUpdate(executionId, 'execution:started', {
      status: 'running',
      message: 'Discovery started',
    });

    // Step 1: Search Google Maps
    emitExecutionUpdate(executionId, 'execution:progress', {
      status: 'running',
      progress: 10,
      step: 'Searching Google Maps...',
    });

    const places = await googleMapsService.searchPlaces({
      query: config.query,
      location: config.location,
      radius: config.radius || 5000,
      maxResults: config.maxResults || 100,
    });

    logger.info('Places found', { executionId, count: places.length });

    emitExecutionUpdate(executionId, 'execution:progress', {
      status: 'running',
      progress: 40,
      step: `Found ${places.length} places`,
    });

    // Step 2: Enrich with details if enabled
    let enriched = 0;
    const enrichedPlaces = [];

    if (config.enrichDetails) {
      const chunks = chunk(places, 5);

      for (let i = 0; i < chunks.length; i++) {
        const batch = chunks[i];
        const details = await Promise.all(
          batch.map((place) =>
            googleMapsService.getPlaceDetails(place.placeId).catch(() => place)
          )
        );
        enrichedPlaces.push(...details);
        enriched += details.length;

        const progress = 40 + Math.round((i / chunks.length) * 30);
        emitExecutionUpdate(executionId, 'execution:progress', {
          status: 'running',
          progress,
          step: `Enriching details: ${enriched}/${places.length}`,
        });

        // Rate limit: 5 requests per batch with delay
        await sleep(1000);
      }
    } else {
      enrichedPlaces.push(...places);
    }

    // Step 3: Create leads
    emitExecutionUpdate(executionId, 'execution:progress', {
      status: 'running',
      progress: 75,
      step: 'Saving leads...',
    });

    const execution = await prisma.execution.findUnique({
      where: { id: executionId },
    });

    if (!execution) {
      throw new Error('Execution not found');
    }

    const leadsData = enrichedPlaces.map((place) => ({
      name: place.name,
      phone: place.phone || null,
      website: place.website || null,
      businessName: place.name,
      address: place.address,
      userId: execution.userId,
      executionId,
      status: 'NEW' as const,
      data: {
        placeId: place.placeId,
        location: place.location,
        rating: place.rating,
        totalRatings: place.totalRatings,
        types: place.types,
        businessStatus: place.businessStatus,
      },
    }));

    const created = await prisma.lead.createMany({
      data: leadsData,
      skipDuplicates: true,
    });

    logger.info('Leads created', { executionId, count: created.count });

    // Step 4: Generate PDF report if enabled
    let reportPath: string | undefined;

    if (config.generateReport) {
      emitExecutionUpdate(executionId, 'execution:progress', {
        status: 'running',
        progress: 85,
        step: 'Generating PDF report...',
      });

      const reportBuffer = await pdfGeneratorService.generateLeadReport(
        leadsData as unknown as Array<Record<string, unknown>>
      );

      // Send email notification if configured
      if (config.notifyEmail) {
        emitExecutionUpdate(executionId, 'execution:progress', {
          status: 'running',
          progress: 92,
          step: 'Sending email notification...',
        });

        await gmailService.sendLeadReport(
          config.notifyEmail,
          reportBuffer,
          created.count
        );
      }
    }

    // Step 5: Mark as completed
    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        result: {
          leadsCount: created.count,
          enriched,
          reportGenerated: !!config.generateReport,
        },
      },
    });

    emitExecutionUpdate(executionId, 'execution:completed', {
      status: 'completed',
      progress: 100,
      leadsCount: created.count,
      enriched,
    });

    logger.info('ZK Hunter discovery completed', {
      executionId,
      leadsCount: created.count,
      enriched,
    });

    return { leadsCount: created.count, enriched };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    logger.error('ZK Hunter discovery failed', {
      executionId,
      error: errorMessage,
    });

    await prisma.execution.update({
      where: { id: executionId },
      data: {
        status: 'FAILED',
        completedAt: new Date(),
        error: errorMessage,
      },
    });

    emitExecutionUpdate(executionId, 'execution:failed', {
      status: 'failed',
      error: errorMessage,
    });

    throw error;
  }
}
