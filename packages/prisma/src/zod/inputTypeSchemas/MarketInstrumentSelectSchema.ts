import { z } from 'zod';
import type { Prisma } from '@prisma/client';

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

export default MarketInstrumentSelectSchema;
