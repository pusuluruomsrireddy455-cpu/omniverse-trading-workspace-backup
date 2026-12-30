import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const HistoricalCandleRecordSelectSchema: z.ZodType<Prisma.HistoricalCandleRecordSelect> = z.object({
  id: z.boolean().optional(),
  instrumentId: z.boolean().optional(),
  symbol: z.boolean().optional(),
  timeframe: z.boolean().optional(),
  timestamp: z.boolean().optional(),
  open: z.boolean().optional(),
  high: z.boolean().optional(),
  low: z.boolean().optional(),
  close: z.boolean().optional(),
  volume: z.boolean().optional(),
  currency: z.boolean().optional(),
  provider: z.boolean().optional(),
  classification: z.boolean().optional(),
  retrievedAt: z.boolean().optional(),
}).strict()

export default HistoricalCandleRecordSelectSchema;
