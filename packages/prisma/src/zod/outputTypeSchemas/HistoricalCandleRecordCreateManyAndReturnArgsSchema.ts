import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalCandleRecordCreateManyInputSchema } from '../inputTypeSchemas/HistoricalCandleRecordCreateManyInputSchema'

export const HistoricalCandleRecordCreateManyAndReturnArgsSchema: z.ZodType<Prisma.HistoricalCandleRecordCreateManyAndReturnArgs> = z.object({
  data: z.union([ HistoricalCandleRecordCreateManyInputSchema,HistoricalCandleRecordCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.HistoricalCandleRecordCreateManyAndReturnArgs>;

export default HistoricalCandleRecordCreateManyAndReturnArgsSchema;
