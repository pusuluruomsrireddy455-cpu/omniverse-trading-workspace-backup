import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const DataQualityEventUncheckedCreateInputSchema: z.ZodType<Prisma.DataQualityEventUncheckedCreateInput> = z.object({
  id: z.number().int().optional(),
  symbol: z.string(),
  provider: z.string(),
  eventType: z.string(),
  severity: z.string(),
  details: z.string(),
  detectedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.DataQualityEventUncheckedCreateInput>;

export default DataQualityEventUncheckedCreateInputSchema;
