import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const MarketInstrumentUncheckedCreateInputSchema: z.ZodType<Prisma.MarketInstrumentUncheckedCreateInput> = z.object({
  instrumentId: z.string(),
  symbol: z.string(),
  displayName: z.string(),
  assetClass: z.string(),
  exchange: z.string(),
  currency: z.string(),
  baseCurrency: z.string(),
  providerSymbol: z.string(),
  tickSize: z.number(),
  minQty: z.number(),
  tradable: z.boolean().optional(),
  timezone: z.string().optional(),
  createdAt: z.coerce.date().optional(),
  updatedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.MarketInstrumentUncheckedCreateInput>;

export default MarketInstrumentUncheckedCreateInputSchema;
