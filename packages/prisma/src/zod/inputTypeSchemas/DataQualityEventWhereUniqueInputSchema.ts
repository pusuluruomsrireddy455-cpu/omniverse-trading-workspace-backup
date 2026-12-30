import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { DataQualityEventWhereInputSchema } from './DataQualityEventWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const DataQualityEventWhereUniqueInputSchema: z.ZodType<Prisma.DataQualityEventWhereUniqueInput> = z.object({
  id: z.number().int()
})
.and(z.object({
  id: z.number().int().optional(),
  AND: z.union([ z.lazy(() => DataQualityEventWhereInputSchema),z.lazy(() => DataQualityEventWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => DataQualityEventWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => DataQualityEventWhereInputSchema),z.lazy(() => DataQualityEventWhereInputSchema).array() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  provider: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  eventType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  severity: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  details: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  detectedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict()) as z.ZodType<Prisma.DataQualityEventWhereUniqueInput>;

export default DataQualityEventWhereUniqueInputSchema;
