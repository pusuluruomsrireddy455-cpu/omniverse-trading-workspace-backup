import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeWhereInputSchema } from '../inputTypeSchemas/SmartTradeWhereInputSchema'
import { SmartTradeOrderByWithRelationInputSchema } from '../inputTypeSchemas/SmartTradeOrderByWithRelationInputSchema'
import { SmartTradeWhereUniqueInputSchema } from '../inputTypeSchemas/SmartTradeWhereUniqueInputSchema'

export const SmartTradeAggregateArgsSchema: z.ZodType<Prisma.SmartTradeAggregateArgs> = z.object({
  where: SmartTradeWhereInputSchema.optional(),
  orderBy: z.union([ SmartTradeOrderByWithRelationInputSchema.array(),SmartTradeOrderByWithRelationInputSchema ]).optional(),
  cursor: SmartTradeWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.SmartTradeAggregateArgs>;

export default SmartTradeAggregateArgsSchema;
