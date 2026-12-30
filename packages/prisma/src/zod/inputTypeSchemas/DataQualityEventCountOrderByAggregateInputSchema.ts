import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';

export const DataQualityEventCountOrderByAggregateInputSchema: z.ZodType<Prisma.DataQualityEventCountOrderByAggregateInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  eventType: z.lazy(() => SortOrderSchema).optional(),
  severity: z.lazy(() => SortOrderSchema).optional(),
  details: z.lazy(() => SortOrderSchema).optional(),
  detectedAt: z.lazy(() => SortOrderSchema).optional()
}).strict() as z.ZodType<Prisma.DataQualityEventCountOrderByAggregateInput>;

export default DataQualityEventCountOrderByAggregateInputSchema;
