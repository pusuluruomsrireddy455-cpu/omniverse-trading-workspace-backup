import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordWhereInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereInputSchema'
import { MarketQuoteRecordOrderByWithAggregationInputSchema } from '../inputTypeSchemas/MarketQuoteRecordOrderByWithAggregationInputSchema'
import { MarketQuoteRecordScalarFieldEnumSchema } from '../inputTypeSchemas/MarketQuoteRecordScalarFieldEnumSchema'
import { MarketQuoteRecordScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/MarketQuoteRecordScalarWhereWithAggregatesInputSchema'

export const MarketQuoteRecordGroupByArgsSchema: z.ZodType<Prisma.MarketQuoteRecordGroupByArgs> = z.object({
  where: MarketQuoteRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketQuoteRecordOrderByWithAggregationInputSchema.array(),MarketQuoteRecordOrderByWithAggregationInputSchema ]).optional(),
  by: MarketQuoteRecordScalarFieldEnumSchema.array(),
  having: MarketQuoteRecordScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordGroupByArgs>;

export default MarketQuoteRecordGroupByArgsSchema;
