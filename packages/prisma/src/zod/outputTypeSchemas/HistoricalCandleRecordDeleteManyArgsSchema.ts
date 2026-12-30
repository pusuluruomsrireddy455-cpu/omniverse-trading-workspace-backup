import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordWhereInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereInputSchema'

export const HistoricalCandleRecordDeleteManyArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordDeleteManyArgs> = z.object({
  where: HistoricalCandleRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordDeleteManyArgs>;

export default HistoricalCandleRecordDeleteManyArgsSchema;
