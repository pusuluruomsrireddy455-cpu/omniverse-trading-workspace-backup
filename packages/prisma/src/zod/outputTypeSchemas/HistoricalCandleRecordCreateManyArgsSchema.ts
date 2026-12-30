import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordCreateManyInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordCreateManyInputSchema'

export const HistoricalCandleRecordCreateManyArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordCreateManyArgs> = z.object({
  data: z.union([ HistoricalCandleRecordCreateManyInputSchema,HistoricalCandleRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordCreateManyArgs>;

export default HistoricalCandleRecordCreateManyArgsSchema;
