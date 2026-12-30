import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketQuoteRecordWhereInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereInputSchema'
import { MarketQuoteRecordOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketQuoteRecordOrderByWithRelationInputSchema'
import { MarketQuoteRecordWhereUniqueInputSchema } from '../inputTypeSchemas/MarketQuoteRecordWhereUniqueInputSchema'

export const MarketQuoteRecordAggregateArgsSchema: z.ZodType<Prisma.MarketQuoteRecordAggregateArgs> = z.object({
  where: MarketQuoteRecordWhereInputSchema.optional(),
  orderBy: z.union([ MarketQuoteRecordOrderByWithRelationInputSchema.array(),MarketQuoteRecordOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketQuoteRecordWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketQuoteRecordAggregateArgs>;

export default MarketQuoteRecordAggregateArgsSchema;
