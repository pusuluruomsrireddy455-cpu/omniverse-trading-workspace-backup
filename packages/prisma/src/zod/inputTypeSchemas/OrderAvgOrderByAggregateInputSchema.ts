import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const OrderAvgOrderByAggregateInputSchema: z.ZodType<Prisma.OrderAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  price: z.lazy(() => SortOrderSchema).optional(),
  stopPrice: z.lazy(() => SortOrderSchema).optional(),
  relativePrice: z.lazy(() => SortOrderSchema).optional(),
  filledPrice: z.lazy(() => SortOrderSchema).optional(),
  fee: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  quantity: z.lazy(() => SortOrderSchema).optional(),
  smartTradeId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.OrderAvgOrderByAggregateInput>;

export default OrderAvgOrderByAggregateInputSchema;
