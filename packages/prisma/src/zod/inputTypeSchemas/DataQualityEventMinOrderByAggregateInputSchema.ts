import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const DataQualityEventMinOrderByAggregateInputSchema: z.ZodType<Prisma.DataQualityEventMinOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  eventType: z.lazy(() => SortOrderSchema).optional(),
  severity: z.lazy(() => SortOrderSchema).optional(),
  details: z.lazy(() => SortOrderSchema).optional(),
  detectedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.DataQualityEventMinOrderByAggregateInput>;

export default DataQualityEventMinOrderByAggregateInputSchema;
