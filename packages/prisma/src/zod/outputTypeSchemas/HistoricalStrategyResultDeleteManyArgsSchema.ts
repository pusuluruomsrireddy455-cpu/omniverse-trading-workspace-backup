import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HistoricalStrategyResultWhereInputSchema } from '../inputTypeSchemas/HistoricalStrategyResultWhereInputSchema'

export const HistoricalStrategyResultDeleteManyArgsSchema: z.ZodType<Prisma.HistoricalStrategyResultDeleteManyArgs> = z.object({
  where: HistoricalStrategyResultWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.HistoricalStrategyResultDeleteManyArgs>;

export default HistoricalStrategyResultDeleteManyArgsSchema;
