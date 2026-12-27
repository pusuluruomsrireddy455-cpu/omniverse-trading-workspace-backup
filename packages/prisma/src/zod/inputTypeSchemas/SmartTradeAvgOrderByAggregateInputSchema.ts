import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const SmartTradeAvgOrderByAggregateInputSchema: z.ZodType<Prisma.SmartTradeAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  exchangeAccountId: z.lazy(() => SortOrderSchema).optional(),
  botId: z.lazy(() => SortOrderSchema).optional(),
  ownerId: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeAvgOrderByAggregateInput>;

export default SmartTradeAvgOrderByAggregateInputSchema;
