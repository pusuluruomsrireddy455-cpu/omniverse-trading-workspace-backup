import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordWhereInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereInputSchema'
import { HistoricalCandleRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordOrderByWithRelationInputSchema'
import { HistoricalCandleRecordWhereUniqueInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereUniqueInputSchema'
import { HistoricalCandleRecordScalarFieldEnumSchema } from '../inputTypeSchemas/HistoricalCandleRecordScalarFieldEnumSchema'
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

export const HistoricalCandleRecordFindFirstOrThrowArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordFindFirstOrThrowArgs> = z.object({
  select: HistoricalCandleRecordSelectSchema.optional(),
  where: HistoricalCandleRecordWhereInputSchema.optional(),
  orderBy: z.union([ HistoricalCandleRecordOrderByWithRelationInputSchema.array(),HistoricalCandleRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: HistoricalCandleRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ HistoricalCandleRecordScalarFieldEnumSchema,HistoricalCandleRecordScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordFindFirstOrThrowArgs>;

export default HistoricalCandleRecordFindFirstOrThrowArgsSchema;
