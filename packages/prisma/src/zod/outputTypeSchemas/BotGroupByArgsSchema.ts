import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotWhereInputSchema } from '../inputTypeSchemas/BotWhereInputSchema'
import { BotOrderByWithAggregationInputSchema } from '../inputTypeSchemas/BotOrderByWithAggregationInputSchema'
import { BotScalarFieldEnumSchema } from '../inputTypeSchemas/BotScalarFieldEnumSchema'
import { BotScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/BotScalarWhereWithAggregatesInputSchema'

export const BotGroupByArgsSchema: z.ZodType<Prisma.BotGroupByArgs> = z.object({
  where: BotWhereInputSchema.optional(),
  orderBy: z.union([ BotOrderByWithAggregationInputSchema.array(),BotOrderByWithAggregationInputSchema ]).optional(),
  by: BotScalarFieldEnumSchema.array(),
  having: BotScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotGroupByArgs>;

export default BotGroupByArgsSchema;
