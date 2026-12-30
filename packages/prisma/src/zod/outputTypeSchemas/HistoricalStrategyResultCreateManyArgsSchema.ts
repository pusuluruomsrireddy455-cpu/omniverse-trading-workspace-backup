import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultCreateManyInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultCreateManyInputSchema'

export const HistoricalStrategyResultCreateManyArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultCreateManyArgs> = z.object({
  data: z.union([ HistoricalStrategyResultCreateManyInputSchema,HistoricalStrategyResultCreateManyInputSchema.array() ]),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultCreateManyArgs>;

export default HistoricalStrategyResultCreateManyArgsSchema;
