import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { SortOrderInputSchema } from './SortOrderInputSchema';
import { ExchangeAccountCountOrderByAggregateInputSchema } from './ExchangeAccountCountOrderByAggregateInputSchema';
import { ExchangeAccountAvgOrderByAggregateInputSchema } from './ExchangeAccountAvgOrderByAggregateInputSchema';
import { ExchangeAccountMaxOrderByAggregateInputSchema } from './ExchangeAccountMaxOrderByAggregateInputSchema';
import { ExchangeAccountMinOrderByAggregateInputSchema } from './ExchangeAccountMinOrderByAggregateInputSchema';
import { ExchangeAccountSumOrderByAggregateInputSchema } from './ExchangeAccountSumOrderByAggregateInputSchema';

export const ExchangeAccountOrderByWithAggregationInputSchema: z.ZodType<Prisma.ExchangeAccountOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  name: z.lazy(() => SortOrderSchema).optional(),
  label: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  exchangeCode: z.lazy(() => SortOrderSchema).optional(),
  apiKey: z.lazy(() => SortOrderSchema).optional(),
  secretKey: z.lazy(() => SortOrderSchema).optional(),
  password: z.union([ z.lazy(() => SortOrderSchema),z.lazy(() => SortOrderInputSchema) ]).optional(),
  isDemoAccount: z.lazy(() => SortOrderSchema).optional(),
  isPaperAccount: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  expired: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => ExchangeAccountCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => ExchangeAccountAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => ExchangeAccountMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => ExchangeAccountMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => ExchangeAccountSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountOrderByWithAggregationInput>;

export default ExchangeAccountOrderByWithAggregationInputSchema;
