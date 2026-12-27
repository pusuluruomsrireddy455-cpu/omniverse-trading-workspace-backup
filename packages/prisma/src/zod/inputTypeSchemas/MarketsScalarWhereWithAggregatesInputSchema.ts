import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringWithAggregatesFilterSchema } from './StringWithAggregatesFilterSchema';
import { DateTimeWithAggregatesFilterSchema } from './DateTimeWithAggregatesFilterSchema';

export const MarketsScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.MarketsScalarWhereWithAggregatesInput> = z.object({
  AND: z.union([ z.lazy(() => MarketsScalarWhereWithAggregatesInputSchema),z.lazy(() => MarketsScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketsScalarWhereWithAggregatesInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketsScalarWhereWithAggregatesInputSchema),z.lazy(() => MarketsScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  exchangeCode: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  markets: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketsScalarWhereWithAggregatesInput>;

export default MarketsScalarWhereWithAggregatesInputSchema;
