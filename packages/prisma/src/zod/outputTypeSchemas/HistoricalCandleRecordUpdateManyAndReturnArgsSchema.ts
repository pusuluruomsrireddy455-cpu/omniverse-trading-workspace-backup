import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordUpdateManyMutationInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUpdateManyMutationInputSchema'
import { HistoricalCandleRecordUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordUncheckedUpdateManyInputSchema'
import { HistoricalCandleRecordWhereInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordWhereInputSchema'

export const HistoricalCandleRecordUpdateManyAndReturnArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordUpdateManyAndReturnArgs> = z.object({
  data: z.union([ HistoricalCandleRecordUpdateManyMutationInputSchema,HistoricalCandleRecordUncheckedUpdateManyInputSchema ]),
  where: HistoricalCandleRecordWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordUpdateManyAndReturnArgs>;

export default HistoricalCandleRecordUpdateManyAndReturnArgsSchema;
