import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const MarketQuoteRecordSelectSchema: z.ZodType<Prisma.MarketQuoteRecordSelect> = z.object({
  id: z.boolean().optional(),
  instrumentId: z.boolean().optional(),
  symbol: z.boolean().optional(),
  assetClass: z.boolean().optional(),
  exchange: z.boolean().optional(),
  price: z.boolean().optional(),
  currency: z.boolean().optional(),
  volume: z.boolean().optional(),
  marketCap: z.boolean().optional(),
  eventTimestamp: z.boolean().optional(),
  retrievedAt: z.boolean().optional(),
  provider: z.boolean().optional(),
  dataSource: z.boolean().optional(),
  classification: z.boolean().optional(),
  validationStatus: z.boolean().optional(),
  qualityScore: z.boolean().optional(),
  issuesJson: z.boolean().optional(),
}).strict()

export default MarketQuoteRecordSelectSchema;
