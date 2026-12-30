import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const DataQualityEventWhereInputSchema: z.ZodType<Prisma.DataQualityEventWhereInput> = z.object({
  AND: z.union([ z.lazy(() => DataQualityEventWhereInputSchema),z.lazy(() => DataQualityEventWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => DataQualityEventWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => DataQualityEventWhereInputSchema),z.lazy(() => DataQualityEventWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  provider: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  eventType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  severity: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  details: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  detectedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.DataQualityEventWhereInput>;

export default DataQualityEventWhereInputSchema;
