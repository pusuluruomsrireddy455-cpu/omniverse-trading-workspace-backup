import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SortOrderSchema } from './SortOrderSchema';
import { DataQualityEventCountOrderByAggregateInputSchema } from './DataQualityEventCountOrderByAggregateInputSchema';
import { DataQualityEventAvgOrderByAggregateInputSchema } from './DataQualityEventAvgOrderByAggregateInputSchema';
import { DataQualityEventMaxOrderByAggregateInputSchema } from './DataQualityEventMaxOrderByAggregateInputSchema';
import { DataQualityEventMinOrderByAggregateInputSchema } from './DataQualityEventMinOrderByAggregateInputSchema';
import { DataQualityEventSumOrderByAggregateInputSchema } from './DataQualityEventSumOrderByAggregateInputSchema';

export const DataQualityEventOrderByWithAggregationInputSchema: z.ZodType<Prisma.DataQualityEventOrderByWithAggregationInput> = z.object({
  id: z.lazy(() => SortOrderSchema).optional(),
  symbol: z.lazy(() => SortOrderSchema).optional(),
  provider: z.lazy(() => SortOrderSchema).optional(),
  eventType: z.lazy(() => SortOrderSchema).optional(),
  severity: z.lazy(() => SortOrderSchema).optional(),
  details: z.lazy(() => SortOrderSchema).optional(),
  detectedAt: z.lazy(() => SortOrderSchema).optional(),
  _count: z.lazy(() => DataQualityEventCountOrderByAggregateInputSchema).optional(),
  _avg: z.lazy(() => DataQualityEventAvgOrderByAggregateInputSchema).optional(),
  _max: z.lazy(() => DataQualityEventMaxOrderByAggregateInputSchema).optional(),
  _min: z.lazy(() => DataQualityEventMinOrderByAggregateInputSchema).optional(),
  _sum: z.lazy(() => DataQualityEventSumOrderByAggregateInputSchema).optional()
}).strict() as z.ZodType<Prisma.DataQualityEventOrderByWithAggregationInput>;

export default DataQualityEventOrderByWithAggregationInputSchema;
