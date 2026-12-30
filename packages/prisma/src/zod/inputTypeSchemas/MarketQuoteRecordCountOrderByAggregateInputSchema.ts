import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const MarketQuoteRecordCountOrderByAggregateInputSchema: z.ZodType<Prisma.MarketQuoteRecordCountOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  instrumentId: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  assetClass: z.lazy(() => SortOrderSchema).optional(),
  exchange: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  currency: z.lazy(() => SortOrderSchema).optional(),
  volume: z.lazy(() => SortOrderSchema).optional(),
  marketCap: z.lazy(() => SortOrderSchema).optional(),
  eventTimestamp: z.lazy(() => SortOrderSchema).optional(),
  retrievedAt: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  dataSource: z.lazy(() => SortOrderSchema).optional(),
  classification: z.lazy(() => SortOrderSchema).optional(),
  validationStatus: z.lazy(() => SortOrderSchema).optional(),
  qualityScore: z.lazy(() => SortOrderSchema).optional(),
  issuesJson: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketQuoteRecordCountOrderByAggregateInput>;

export default MarketQuoteRecordCountOrderByAggregateInputSchema;
