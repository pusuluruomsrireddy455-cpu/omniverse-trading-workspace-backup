import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const MarketScanResultRecordUncheckedCreateInputSchema: z.ZodType<Prisma.MarketScanResultRecordUncheckedCreateInput> = z.object({
  id: z.number().int().optional(),
  scanId: z.string(),
  symbol: z.string(),
  assetClass: z.string(),
  exchange: z.string(),
  marketStatus: z.string(),
  price: z.number(),
  currency: z.string(),
  changePct: z.number().optional().nullable(),
  volatilityPct: z.number().optional().nullable(),
  volumeRatio: z.number().optional().nullable(),
  trend: z.string().optional().nullable(),
  unusualVolume: z.boolean().optional(),
  provider: z.string(),
  classification: z.string(),
  scannedAt: z.coerce.date().optional()
}).strict() as z.ZodType<Prisma.MarketScanResultRecordUncheckedCreateInput>;

export default MarketScanResultRecordUncheckedCreateInputSchema;
