import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotLogWhereInputSchema } from '../inputTypeSchemas/BotLogWhereInputSchema'
import { BotLogOrderByWithRelationInputSchema } from '../inputTypeSchemas/BotLogOrderByWithRelationInputSchema'
import { BotLogWhereUniqueInputSchema } from '../inputTypeSchemas/BotLogWhereUniqueInputSchema'

export const BotLogAggregateArgsSchema: z.ZodType<Prisma.BotLogAggregateArgs> = z.object({
  where: BotLogWhereInputSchema.optional(),
  orderBy: z.union([ BotLogOrderByWithRelationInputSchema.array(),BotLogOrderByWithRelationInputSchema ]).optional(),
  cursor: BotLogWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotLogAggregateArgs>;

export default BotLogAggregateArgsSchema;
