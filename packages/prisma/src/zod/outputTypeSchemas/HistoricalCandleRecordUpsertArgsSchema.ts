import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereUniqueInputSchema'
import { HistoricalCandleRecordCreateInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordCreateInputSchema'
import { HistoricalCandleRecordUncheckedCreateInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUncheckedCreateInputSchema'
import { HistoricalCandleRecordUpdateInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUpdateInputSchema'
import { HistoricalCandleRecordUncheckedUpdateInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUncheckedUpdateInputSchema'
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

export const HistoricalCandleRecordUpsertArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordUpsertArgs> = z.object({
  select: HistoricalCandleRecordSelectSchema.optional(),
  where: HistoricalCandleRecordWhereUniqueInputSchema,
  create: z.union([ HistoricalCandleRecordCreateInputSchema,HistoricalCandleRecordUncheckedCreateInputSchema ]),
  update: z.union([ HistoricalCandleRecordUpdateInputSchema,HistoricalCandleRecordUncheckedUpdateInputSchema ]),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordUpsertArgs>;

export default HistoricalCandleRecordUpsertArgsSchema;
