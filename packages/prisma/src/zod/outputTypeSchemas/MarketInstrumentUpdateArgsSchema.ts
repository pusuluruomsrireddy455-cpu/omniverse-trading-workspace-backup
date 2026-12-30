import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentUpdateInputSchema } from '../inputTypeSchemas/MarketInstrumentUpdateInputSchema'
import { MarketInstrumentUncheckedUpdateInputSchema } from '../inputTypeSchemas/MarketInstrumentUncheckedUpdateInputSchema'
import { MarketInstrumentWhereUniqueInputSchema } from '../inputTypeSchemas/MarketInstrumentWhereUniqueInputSchema'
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

export const MarketInstrumentUpdateArgsSchema: z.ZodType<Prisma.MarketInstrumentUpdateArgs> = z.object({
  select: MarketInstrumentSelectSchema.optional(),
  data: z.union([ MarketInstrumentUpdateInputSchema,MarketInstrumentUncheckedUpdateInputSchema ]),
  where: MarketInstrumentWhereUniqueInputSchema,
}).strict() as z.ZodType<Prisma.MarketInstrumentUpdateArgs>;

export default MarketInstrumentUpdateArgsSchema;
