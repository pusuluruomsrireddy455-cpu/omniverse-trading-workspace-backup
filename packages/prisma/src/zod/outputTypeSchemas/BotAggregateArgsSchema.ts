import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { BotWhereInputSchema } from '../inputTypeSchemas/BotWhereInputSchema'
import { BotOrderByWithRelationInputSchema } from '../inputTypeSchemas/BotOrderByWithRelationInputSchema'
import { BotWhereUniqueInputSchema } from '../inputTypeSchemas/BotWhereUniqueInputSchema'

export const BotAggregateArgsSchema: z.ZodType<Prisma.BotAggregateArgs> = z.object({
  where: BotWhereInputSchema.optional(),
  orderBy: z.union([ BotOrderByWithRelationInputSchema.array(),BotOrderByWithRelationInputSchema ]).optional(),
  cursor: BotWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.BotAggregateArgs>;

export default BotAggregateArgsSchema;
