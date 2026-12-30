import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentWhereInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereInputSchema'
import { MarketInstrumentOrderByWithAggregationInputSchema } from '../inputTypeSchemas/MarketInstrumentOrderByWithAggregationInputSchema'
import { MarketInstrumentScalarFieldEnumSchema } from '../inputTypeSchemas/MarketInstrumentScalarFieldEnumSchema'
import { MarketInstrumentScalarWhereWithAggregatesInputSchema } from '../inputTypeSchemas/MarketInstrumentScalarWhereWithAggregatesInputSchema'

export const MarketInstrumentGroupByArgsSchema: z.ZodType<Prisma.MarketInstrumentGroupByArgs> = z.object({
  where: MarketInstrumentWhereInputSchema.optional(),
  orderBy: z.union([ MarketInstrumentOrderByWithAggregationInputSchema.array(),MarketInstrumentOrderByWithAggregationInputSchema ]).optional(),
  by: MarketInstrumentScalarFieldEnumSchema.array(),
  having: MarketInstrumentScalarWhereWithAggregatesInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketInstrumentGroupByArgs>;

export default MarketInstrumentGroupByArgsSchema;
