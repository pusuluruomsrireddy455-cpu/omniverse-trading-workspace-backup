import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultUpdateManyMutationInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultUpdateManyMutationInputSchema'
import { HistoricalStrategyResultUncheckedUpdateManyInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultUncheckedUpdateManyInputSchema'
import { HistoricalStrategyResultWhereInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereInputSchema'

export const HistoricalStrategyResultUpdateManyArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultUpdateManyArgs> = z.object({
  data: z.union([ HistoricalStrategyResultUpdateManyMutationInputSchema,HistoricalStrategyResultUncheckedUpdateManyInputSchema ]),
  where: HistoricalStrategyResultWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultUpdateManyArgs>;

export default HistoricalStrategyResultUpdateManyArgsSchema;
