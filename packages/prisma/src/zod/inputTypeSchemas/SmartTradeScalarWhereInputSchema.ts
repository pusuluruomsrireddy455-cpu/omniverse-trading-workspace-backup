import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { IntNullableFilterSchema } from './IntNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const SmartTradeScalarWhereInputSchema: z.ZodType<Prisma.SmartTradeScalarWhereInput> = z.object({
  AND: z.union([ z.lazy(() => SmartTradeScalarWhereInputSchema),z.lazy(() => SmartTradeScalarWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => SmartTradeScalarWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => SmartTradeScalarWhereInputSchema),z.lazy(() => SmartTradeScalarWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  type: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  entryType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  takeProfitType: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  symbol: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  ref: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  exchangeAccountId: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  botId: z.union([ z.lazy(() => IntNullableFilterSchema),z.number() ]).optional().nullable(),
  ownerId: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeScalarWhereInput>;

export default SmartTradeScalarWhereInputSchema;
