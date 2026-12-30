import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const DataQualityEventCreateManyInputSchema: z.ZodType<Prisma.DataQualityEventCreateManyInput> = z.object({
  id: z.number().int().optional(),
  symbol: z.string(),
  provider: z.string(),
  eventType: z.string(),
  severity: z.string(),
  details: z.string(),
  detectedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.DataQualityEventCreateManyInput>;

export default DataQualityEventCreateManyInputSchema;
