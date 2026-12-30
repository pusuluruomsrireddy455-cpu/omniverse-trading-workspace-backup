import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';

export const MarketQuoteRecordOrderByWithRelationInputSchema: z.ZodType<Prisma.MarketQuoteRecordOrderByWithRelationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  instrumentId: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  assetClass: z.lazy(() => SortOrderSchema).optional(),
  exchange: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  currency: z.lazy(() => SortOrderSchema).optional(),
  volume: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  marketCap: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  eventTimestamp: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  retrievedAt: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  dataSource: z.lazy(() => SortOrderSchema).optional(),
  classification: z.lazy(() => SortOrderSchema).optional(),
  validationStatus: z.lazy(() => SortOrderSchema).optional(),
  qualityScore: z.lazy(() => SortOrderSchema).optional(),
  issuesJson: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.MarketQuoteRecordOrderByWithRelationInput>;

export default MarketQuoteRecordOrderByWithRelationInputSchema;
