import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const DataQualityEventSumOrderByAggregateInputSchema: z.ZodType<Prisma.DataQualityEventSumOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.DataQualityEventSumOrderByAggregateInput>;

export default DataQualityEventSumOrderByAggregateInputSchema;
