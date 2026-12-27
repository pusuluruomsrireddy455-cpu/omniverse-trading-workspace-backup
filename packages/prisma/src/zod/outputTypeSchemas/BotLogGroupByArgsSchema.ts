import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogWhereInputSchema } from '../inputTypeSchemas/BotLogWhereInputSchema'
import { BotLogOrderByWithAggregationInputSchema } from '../inputTypeSchemas/BotLogOrderByWithAggregationInputSchema'
import { BotLogScalarFieldEnumSchema } from '../inputTypeSchemas/BotLogScalarFieldEnumSchema'
import { BotLogScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/BotLogScalarWhereWithAggregatesInputSchema'

export const BotLogGroupByArgsSchema: z.ZodType<Prisma.BotLogGroupByArgs> = z.object({
  where: BotLogWhereInputSchema.optional(),
  orderBy: z.union([ BotLogOrderByWithAggregationInputSchema.array(),BotLogOrderByWithAggregationInputSchema ]).optional(),
  by: BotLogScalarFieldEnumSchema.array(),
  having: BotLogScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotLogGroupByArgs>;

export default BotLogGroupByArgsSchema;
