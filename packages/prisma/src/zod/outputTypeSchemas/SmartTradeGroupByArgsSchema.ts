import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { SmartTradeWhereInputSchema } from '../inputTypeSchemas/SmartTradeWhereInputSchema'
import { SmartTradeOrderByWithAggregationInputSchema } from '../inputTypeSchemas/SmartTradeOrderByWithAggregationInputSchema'
import { SmartTradeScalarFieldEnumSchema } from '../inputTypeSchemas/SmartTradeScalarFieldEnumSchema'
import { SmartTradeScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/SmartTradeScalarWhereWithAggregatesInputSchema'

export const SmartTradeGroupByArgsSchema: z.ZodType<Prisma.SmartTradeGroupByArgs> = z.object({
  where: SmartTradeWhereInputSchema.optional(),
  orderBy: z.union([ SmartTradeOrderByWithAggregationInputSchema.array(),SmartTradeOrderByWithAggregationInputSchema ]).optional(),
  by: SmartTradeScalarFieldEnumSchema.array(),
  having: SmartTradeScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.SmartTradeGroupByArgs>;

export default SmartTradeGroupByArgsSchema;
