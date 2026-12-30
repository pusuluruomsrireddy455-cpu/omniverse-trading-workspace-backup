import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntWithAggregatesFilterSchema } from './IntWithAggregatesFilterSchema';
import { StringWithAggregatesFilterSchema } from './StringWithAggregatesFilterSchema';
import { DateTimeWithAggregatesFilterSchema } from './DateTimeWithAggregatesFilterSchema';

export const DataQualityEventScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.DataQualityEventScalarWhereWithAggregatesInput> = z.object({
  AND: z.union([ z.lazy(() => DataQualityEventScalarWhereWithAggregatesInputSchema),z.lazy(() => DataQualityEventScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  OR: z.lazy(() => DataQualityEventScalarWhereWithAggregatesInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => DataQualityEventScalarWhereWithAggregatesInputSchema),z.lazy(() => DataQualityEventScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  symbol: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  provider: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  eventType: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  severity: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  details: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  detectedAt: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.DataQualityEventScalarWhereWithAggregatesInput>;

export default DataQualityEventScalarWhereWithAggregatesInputSchema;
