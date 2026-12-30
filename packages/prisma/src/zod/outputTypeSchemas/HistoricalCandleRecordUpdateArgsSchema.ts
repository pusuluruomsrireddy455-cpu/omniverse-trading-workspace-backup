import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordUpdateInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUpdateInputSchema'
import { HistoricalCandleRecordUncheckedUpdateInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUncheckedUpdateInputSchema'
import { HistoricalCandleRecordWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereUniqueInputSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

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

export const HistoricalCandleRecordUpdateArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordUpdateArgs> = z.object({
  select: HistoricalCandleRecordSelectSchema.optional(),
  data: z.union([ HistoricalCandleRecordUpdateInputSchema,HistoricalCandleRecordUncheckedUpdateInputSchema ]),
  where: HistoricalCandleRecordWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordUpdateArgs>;

export default HistoricalCandleRecordUpdateArgsSchema;
