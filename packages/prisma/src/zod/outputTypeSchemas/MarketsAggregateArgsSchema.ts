import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsWhereInputSchema } from '../inputTypeSchemas/MarketsWhereInputSchema'
import { MarketsOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketsOrderByWithRelationInputSchema'
import { MarketsWhereUniqueInputSchema } from '../inputTypeSchemas/MarketsWhereUniqueInputSchema'

export const MarketsAggregateArgsSchema: z.ZodType<Prisma.MarketsAggregateArgs> = z.object({
  where: MarketsWhereInputSchema.optional(),
  orderBy: z.union([ MarketsOrderByWithRelationInputSchema.array(),MarketsOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketsWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketsAggregateArgs>;

export default MarketsAggregateArgsSchema;
