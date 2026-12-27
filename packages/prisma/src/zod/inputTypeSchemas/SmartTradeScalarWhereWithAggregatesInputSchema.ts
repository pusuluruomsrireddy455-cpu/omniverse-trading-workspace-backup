import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntWithAggregatesFilterSchema } from './IntWithAggregatesFilterSchema';
import { StringWithAggregatesFilterSchema } from './StringWithAggregatesFilterSchema';
import { StringNullableWithAggregatesFilterSchema } from './StringNullableWithAggregatesFilterSchema';
import { IntNullableWithAggregatesFilterSchema } from './IntNullableWithAggregatesFilterSchema';
import { DateTimeWithAggregatesFilterSchema } from './DateTimeWithAggregatesFilterSchema';

export const SmartTradeScalarWhereWithAggregatesInputSchema: z.ZodType<Prisma.SmartTradeScalarWhereWithAggregatesInput> = z.object({
  AND: z.union([ z.lazy(() => SmartTradeScalarWhereWithAggregatesInputSchema),z.lazy(() => SmartTradeScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  OR: z.lazy(() => SmartTradeScalarWhereWithAggregatesInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => SmartTradeScalarWhereWithAggregatesInputSchema),z.lazy(() => SmartTradeScalarWhereWithAggregatesInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  type: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  entryType: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  takeProfitType: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringWithAggregatesFilterSchema),z.string() ]).optional(),
  ref: z.union([ z.lazy(() => StringNullableWithAggregatesFilterSchema),z.string() ]).optional().nullable(),
  exchangeAccountId: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  botId: z.union([ z.lazy(() => IntNullableWithAggregatesFilterSchema),z.number() ]).optional().nullable(),
  ownerId: z.union([ z.lazy(() => IntWithAggregatesFilterSchema),z.number() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeWithAggregatesFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeScalarWhereWithAggregatesInput>;

export default SmartTradeScalarWhereWithAggregatesInputSchema;
