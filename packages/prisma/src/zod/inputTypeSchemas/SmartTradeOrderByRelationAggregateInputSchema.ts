import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const SmartTradeOrderByRelationAggregateInputSchema: z.ZodType<Prisma.SmartTradeOrderByRelationAggregateInput> = z.object({
  _count: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeOrderByRelationAggregateInput>;

export default SmartTradeOrderByRelationAggregateInputSchema;
