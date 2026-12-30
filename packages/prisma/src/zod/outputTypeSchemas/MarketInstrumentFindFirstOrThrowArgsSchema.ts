import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentWhereInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereInputSchema'
import { MarketInstrumentOrderByWithRelationInputSchema } from '../inputTypeSchemas/MarketInstrumentOrderByWithRelationInputSchema'
import { MarketInstrumentWhereUniqueInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereUniqueInputSchema'
import { MarketInstrumentScalarFieldEnumSchema } from '../inputTypeSchemas/MarketInstrumentScalarFieldEnumSchema'
// Select schema needs to be in file to prevent circular imports
//------------------------------------------------------

export const MarketInstrumentSelectSchema: z.ZodType<Prisma.MarketInstrumentSelect> = z.object({
  instrumentId: z.boolean().optional(),
  symbol: z.boolean().optional(),
  displayName: z.boolean().optional(),
  assetClass: z.boolean().optional(),
  exchange: z.boolean().optional(),
  currency: z.boolean().optional(),
  baseCurrency: z.boolean().optional(),
  providerSymbol: z.boolean().optional(),
  tickSize: z.boolean().optional(),
  minQty: z.boolean().optional(),
  tradable: z.boolean().optional(),
  timezone: z.boolean().optional(),
  createdAt: z.boolean().optional(),
  updatedAt: z.boolean().optional(),
}).strict()

export const MarketInstrumentFindFirstOrThrowArgsSchema: z.ZodType<Prisma.MarketInstrumentFindFirstOrThrowArgs> = z.object({
  select: MarketInstrumentSelectSchema.optional(),
  where: MarketInstrumentWhereInputSchema.optional(),
  orderBy: z.union([ MarketInstrumentOrderByWithRelationInputSchema.array(),MarketInstrumentOrderByWithRelationInputSchema ]).optional(),
  cursor: MarketInstrumentWhereUniqueInputSchema.optional(),
  take: z.number().optional(),
  skip: z.number().optional(),
  distinct: z.union([ MarketInstrumentScalarFieldEnumSchema,MarketInstrumentScalarFieldEnumSchema.array() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketInstrumentFindFirstOrThrowArgs>;

export default MarketInstrumentFindFirstOrThrowArgsSchema;
