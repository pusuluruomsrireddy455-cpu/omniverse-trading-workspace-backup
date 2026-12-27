import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const SmartTradeCountOrderByAggregateInputSchema: z.ZodType<Prisma.SmartTradeCountOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  type: z.lazy(() => SortOrderSchema).optional(),
  entryType: z.lazy(() => SortOrderSchema).optional(),
  takeProfitType: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  ref: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  botId: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional(),
  createdAt: z.lazy(() => SortOrderSchema).optional(),
  updatedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeCountOrderByAggregateInput>;

export default SmartTradeCountOrderByAggregateInputSchema;
