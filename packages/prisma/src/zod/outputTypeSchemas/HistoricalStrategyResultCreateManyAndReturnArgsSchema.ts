import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultCreateManyInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultCreateManyInputSchema'

export const HistoricalStrategyResultCreateManyAndReturnArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultCreateManyAndReturnArgs> = z.object({
  data: z.union([ HistoricalStrategyResultCreateManyInputSchema,HistoricalStrategyResultCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultCreateManyAndReturnArgs>;

export default HistoricalStrategyResultCreateManyAndReturnArgsSchema;
