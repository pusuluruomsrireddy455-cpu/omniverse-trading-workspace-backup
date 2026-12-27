import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ExchangeAccountCountOrderByAggregateInputSchema: z.ZodType<Prisma.ExchangeAccountCountOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  name: z.lazy(() => SortOrderSchema).optional(),
  label: z.lazy(() => SortOrderSchema).optional(),
  exchangeCode: z.lazy(() => SortOrderSchema).optional(),
  apiKey: z.lazy(() => SortOrderSchema).optional(),
  secretKey: z.lazy(() => SortOrderSchema).optional(),
  password: z.lazy(() => SortOrderSchema).optional(),
  isDemoAccount: z.lazy(() => SortOrderSchema).optional(),
  isPaperAccount: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional(),
  expired: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountCountOrderByAggregateInput>;

export default ExchangeAccountCountOrderByAggregateInputSchema;
