import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const MarketQuoteRecordUncheckedCreateInputSchema: z.ZodType<Prisma.MarketQuoteRecordUncheckedCreateInput> = z.object({
  id: z.number().int().optional(),
  instrumentId: z.string(),
  symbol: z.string(),
  assetClass: z.string(),
  exchange: z.string(),
  price: z.number(),
  currency: z.string(),
  volume: z.number().optional().nullable(),
  marketCap: z.number().optional().nullable(),
  eventTimestamp: z.coerce.date().optional().nullable(),
  retrievedAt: z.coerce.date().optional(),
  provider: z.string(),
  dataSource: z.string(),
  classification: z.string(),
  validationStatus: z.string(),
  qualityScore: z.number().int().optional(),
  issuesJson: z.string().optional()
}).strict() as z.ZodType<Prisma.MarketQuoteRecordUncheckedCreateInput>;

export default MarketQuoteRecordUncheckedCreateInputSchema;
