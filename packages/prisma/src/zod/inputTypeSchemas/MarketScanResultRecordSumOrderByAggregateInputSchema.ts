import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketScanResultRecordSumOrderByAggregateInputSchema: z.ZodType<Prisma.MarketScanResultRecordSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  changePct: z.lazy(() => SortOrderSchema).optional(),
  volatilityPct: z.lazy(() => SortOrderSchema).optional(),
  volumeRatio: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketScanResultRecordSumOrderByAggregateInput>;

export default MarketScanResultRecordSumOrderByAggregateInputSchema;
