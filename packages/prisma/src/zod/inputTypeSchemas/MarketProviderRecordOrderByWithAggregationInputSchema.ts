import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { MarketProviderRecordCountOrderByAggregateInputSchema } from './MarketProviderRecordCountOrderByAggregateInputSchema';
import { MarketProviderRecordAvgOrderByAggregateInputSchema } from './MarketProviderRecordAvgOrderByAggregateInputSchema';
import { MarketProviderRecordMaxOrderByAggregateInputSchema } from './MarketProviderRecordMaxOrderByAggregateInputSchema';
import { MarketProviderRecordMinOrderByAggregateInputSchema } from './MarketProviderRecordMinOrderByAggregateInputSchema';
import { MarketProviderRecordSumOrderByAggregateInputSchema } from './MarketProviderRecordSumOrderByAggregateInputSchema';

export const MarketProviderRecordOrderByWithAggregationInputSchema: z.ZodType<Prisma.MarketProviderRecordOrderByWithAggregationInput> = z.object({
  providerId: z.lazy(() => SortOrderSchema).optional(),
  displayName: z.lazy(() => SortOrderSchema).optional(),
  tier: z.lazy(() => SortOrderSchema).optional(),
  enabled: z.lazy(() => SortOrderSchema).optional(),
  configured: z.lazy(() => SortOrderSchema).optional(),
  minuteQuotaLimit: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  dailyQuotaLimit: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  monthlyQuotaLimit: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  priority: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => MarketProviderRecordCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => MarketProviderRecordAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => MarketProviderRecordMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => MarketProviderRecordMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => MarketProviderRecordSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.MarketProviderRecordOrderByWithAggregationInput>;

export default MarketProviderRecordOrderByWithAggregationInputSchema;
