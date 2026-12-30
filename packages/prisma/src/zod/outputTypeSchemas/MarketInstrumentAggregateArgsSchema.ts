import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentWhereInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereInputSchema'
import { MarketInstrumentOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketInstrumentOrderByWithRelationInputSchema'
import { MarketInstrumentWhereUniqueInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereUniqueInputSchema'

export const MarketInstrumentAggregateArgsSchema: z.ZodType<Prisma.MarketInstrumentAggregateArgs> = z.object({
  where: MarketInstrumentWhereInputSchema.optional(),
  orderBy: z.union([ MarketInstrumentOrderByWithRelationInputSchema.array(),MarketInstrumentOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketInstrumentWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
}).strict() as z.ZodType<Prisma.MarketInstrumentAggregateArgs>;

export default MarketInstrumentAggregateArgsSchema;
