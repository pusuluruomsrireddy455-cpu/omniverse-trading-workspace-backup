import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketScanResultRecordCountOrderByAggregateInputSchema: z.ZodType<Prisma.MarketScanResultRecordCountOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  scanId: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  assetClass: z.lazy(() => SortOrderSchema).optional(),
  exchange: z.lazy(() => SortOrderSchema).optional(),
  marketStatus: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  currency: z.lazy(() => SortOrderSchema).optional(),
  changePct: z.lazy(() => SortOrderSchema).optional(),
  volatilityPct: z.lazy(() => SortOrderSchema).optional(),
  volumeRatio: z.lazy(() => SortOrderSchema).optional(),
  trend: z.lazy(() => SortOrderSchema).optional(),
  unusualVolume: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  classification: z.lazy(() => SortOrderSchema).optional(),
  scannedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketScanResultRecordCountOrderByAggregateInput>;

export default MarketScanResultRecordCountOrderByAggregateInputSchema;
