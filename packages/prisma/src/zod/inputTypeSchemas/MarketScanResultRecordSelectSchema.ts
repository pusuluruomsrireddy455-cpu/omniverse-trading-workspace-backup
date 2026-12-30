import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export const MarketScanResultRecordSelectSchema: z.ZodType<Prisma.MarketScanResultRecordSelect> = z.object({
  id: z.boolean().optional(),
  scanId: z.boolean().optional(),
  symbol: z.boolean().optional(),
  assetClass: z.boolean().optional(),
  exchange: z.boolean().optional(),
  marketStatus: z.boolean().optional(),
  price: z.boolean().optional(),
  currency: z.boolean().optional(),
  changePct: z.boolean().optional(),
  volatilityPct: z.boolean().optional(),
  volumeRatio: z.boolean().optional(),
  trend: z.boolean().optional(),
  unusualVolume: z.boolean().optional(),
  provider: z.boolean().optional(),
  classification: z.boolean().optional(),
  scannedAt: z.boolean().optional(),
}).strict()

export default MarketScanResultRecordSelectSchema;
