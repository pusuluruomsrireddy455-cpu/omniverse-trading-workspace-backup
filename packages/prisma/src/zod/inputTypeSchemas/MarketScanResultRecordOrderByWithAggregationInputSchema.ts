import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { MarketScanResultRecordCountOrderByAggregateInputSchema } from './MarketScanResultRecordCountOrderByAggregateInputSchema';
import { MarketScanResultRecordAvgOrderByAggregateInputSchema } from './MarketScanResultRecordAvgOrderByAggregateInputSchema';
import { MarketScanResultRecordMaxOrderByAggregateInputSchema } from './MarketScanResultRecordMaxOrderByAggregateInputSchema';
import { MarketScanResultRecordMinOrderByAggregateInputSchema } from './MarketScanResultRecordMinOrderByAggregateInputSchema';
import { MarketScanResultRecordSumOrderByAggregateInputSchema } from './MarketScanResultRecordSumOrderByAggregateInputSchema';

export const MarketScanResultRecordOrderByWithAggregationInputSchema: z.ZodType<Prisma.MarketScanResultRecordOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  scanId: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  assetClass: z.lazy(() => SortOrderSchema).optional(),
  exchange: z.lazy(() => SortOrderSchema).optional(),
  marketStatus: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  currency: z.lazy(() => SortOrderSchema).optional(),
  changePct: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  volatilityPct: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  volumeRatio: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  trend: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  unusualVolume: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  classification: z.lazy(() => SortOrderSchema).optional(),
  scannedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => MarketScanResultRecordCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => MarketScanResultRecordAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => MarketScanResultRecordMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => MarketScanResultRecordMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => MarketScanResultRecordSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.MarketScanResultRecordOrderByWithAggregationInput>;

export default MarketScanResultRecordOrderByWithAggregationInputSchema;
