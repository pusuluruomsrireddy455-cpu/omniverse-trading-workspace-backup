import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketQuoteRecordSumOrderByAggregateInputSchema: z.ZodType<Prisma.MarketQuoteRecordSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  volume: z.lazy(() => SortOrderSchema).optional(),
  marketCap: z.lazy(() => SortOrderSchema).optional(),
  qualityScore: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketQuoteRecordSumOrderByAggregateInput>;

export default MarketQuoteRecordSumOrderByAggregateInputSchema;
