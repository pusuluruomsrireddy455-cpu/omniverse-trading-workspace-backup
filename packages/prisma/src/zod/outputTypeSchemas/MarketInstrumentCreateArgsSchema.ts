import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { MarketInstrumentCreateInputSchema } from '../inputTypeSchemas/MarketInstrumentCreateInputSchema'
import { MarketInstrumentUncheckedCreateInputSchema } from '../inputTypeSchemas/MarketInstrumentUncheckedCreateInputSchema'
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

export const MarketInstrumentCreateArgsSchema: z.ZodType<Prisma.MarketInstrumentCreateArgs> = z.object({
  select: MarketInstrumentSelectSchema.optional(),
  data: z.union([ MarketInstrumentCreateInputSchema,MarketInstrumentUncheckedCreateInputSchema ]),
}).strict() as z.ZodType<Prisma.MarketInstrumentCreateArgs>;

export default MarketInstrumentCreateArgsSchema;
