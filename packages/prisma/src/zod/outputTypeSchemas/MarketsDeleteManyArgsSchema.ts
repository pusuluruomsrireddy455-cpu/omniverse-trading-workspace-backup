import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsWhereInputSchema } from '../inputTypeSchemas/MarketsWhereInputSchema'

export const MarketsDeleteManyArgsSchema: z.ZodType<Prisma.MarketsDeleteManyArgs> = z.object({
  where: MarketsWhereInputSchema.optional(),
  limit: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketsDeleteManyArgs>;

export default MarketsDeleteManyArgsSchema;
