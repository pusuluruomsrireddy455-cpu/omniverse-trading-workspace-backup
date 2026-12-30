import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordUpdateManyMutationInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUpdateManyMutationInputSchema'
import { HistoricalCandleRecordUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUncheckedUpdateManyInputSchema'
import { HistoricalCandleRecordWhereInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereInputSchema'

export const HistoricalCandleRecordUpdateManyArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordUpdateManyArgs> = z.object({
  data: z.union([ HistoricalCandleRecordUpdateManyMutationInputSchema,HistoricalCandleRecordUncheckedUpdateManyInputSchema ]),
  where: HistoricalCandleRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordUpdateManyArgs>;

export default HistoricalCandleRecordUpdateManyArgsSchema;
