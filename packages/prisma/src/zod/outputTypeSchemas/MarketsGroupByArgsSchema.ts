import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketsWhereInputSchema } from '../inputTypeSchemas/MarketsWhereInputSchema'
import { MarketsOrderByWithAggregationInputSchema } from '../inputTypeSchemas/MarketsOrderByWithAggregationInputSchema'
import { MarketsScalarFieldEnumSchema } from '../inputTypeSchemas/MarketsScalarFieldEnumSchema'
import { MarketsScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/MarketsScalarWhereWithAggregatesInputSchema'

export const MarketsGroupByArgsSchema: z.ZodType<Prisma.MarketsGroupByArgs> = z.object({
  where: MarketsWhereInputSchema.optional(),
  orderBy: z.union([ MarketsOrderByWithAggregationInputSchema.array(),MarketsOrderByWithAggregationInputSchema ]).optional(),
  by: MarketsScalarFieldEnumSchema.array(),
  having: MarketsScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketsGroupByArgs>;

export default MarketsGroupByArgsSchema;
