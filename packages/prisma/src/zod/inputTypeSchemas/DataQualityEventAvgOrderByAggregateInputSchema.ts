import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const DataQualityEventAvgOrderByAggregateInputSchema: z.ZodType<Prisma.DataQualityEventAvgOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.DataQualityEventAvgOrderByAggregateInput>;

export default DataQualityEventAvgOrderByAggregateInputSchema;
