import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const BotLogOrderByRelationAggregateInputSchema: z.ZodType<Prisma.BotLogOrderByRelationAggregateInput> = z.object({
  _count: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.BotLogOrderByRelationAggregateInput>;

export default BotLogOrderByRelationAggregateInputSchema;
