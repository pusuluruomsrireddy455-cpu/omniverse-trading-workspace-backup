import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const HistoricalCandleRecordUncheckedCreateInputSchema: z.ZodType<Prisma.HistoricalCandleRecordUncheckedCreateInput> = z.object({
  id: z.number().int().optional(),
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
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordUncheckedCreateInput>;

export default HistoricalCandleRecordUncheckedCreateInputSchema;
