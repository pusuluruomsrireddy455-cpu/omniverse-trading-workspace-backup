import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const ExchangeAccountOrderByRelationAggregateInputSchema: z.ZodType<Prisma.ExchangeAccountOrderByRelationAggregateInput> = z.object({
  _count: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountOrderByRelationAggregateInput>;

export default ExchangeAccountOrderByRelationAggregateInputSchema;
