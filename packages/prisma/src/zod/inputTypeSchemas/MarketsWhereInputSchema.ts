import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFilterSchema } from './StringFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const MarketsWhereInputSchema: z.ZodType<Prisma.MarketsWhereInput> = z.object({
  AND: z.union([ z.lazy(() => MarketsWhereInputSchema),z.lazy(() => MarketsWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => MarketsWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => MarketsWhereInputSchema),z.lazy(() => MarketsWhereInputSchema).array() ]).optional(),
  exchangeCode: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  markets: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.MarketsWhereInput>;

export default MarketsWhereInputSchema;
