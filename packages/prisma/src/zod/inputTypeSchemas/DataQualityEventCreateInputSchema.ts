import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const DataQualityEventCreateInputSchema: z.ZodType<Prisma.DataQualityEventCreateInput> = z.object({
  symbol: z.string(),
  provider: z.string(),
  eventType: z.string(),
  severity: z.string(),
  details: z.string(),
  detectedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.DataQualityEventCreateInput>;

export default DataQualityEventCreateInputSchema;
