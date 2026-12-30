import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const HistoricalCandleRecordCreateInputSchema: z.ZodType<Prisma.HistoricalCandleRecordCreateInput> = z.object({
  instrumentId: z.string(),
  symbol: z.string(),
  timeframe: z.string(),
  timestamp: z.coerce.date(),
  open: z.number(),
  high: z.number(),
  low: z.number(),
  close: z.number(),
  volume: z.number(),
  currency: z.string(),
  provider: z.string(),
  classification: z.string(),
  retrievedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordCreateInput>;

export default HistoricalCandleRecordCreateInputSchema;
