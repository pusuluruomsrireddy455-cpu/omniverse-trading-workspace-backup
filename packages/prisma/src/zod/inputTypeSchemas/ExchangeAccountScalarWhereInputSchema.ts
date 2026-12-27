import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { BoolFilterSchema } from './BoolFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const ExchangeAccountScalarWhereInputSchema: z.ZodType<Prisma.ExchangeAccountScalarWhereInput> = z.object({
  AND: z.union([ z.lazy(() => ExchangeAccountScalarWhereInputSchema),z.lazy(() => ExchangeAccountScalarWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => ExchangeAccountScalarWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => ExchangeAccountScalarWhereInputSchema),z.lazy(() => ExchangeAccountScalarWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  name: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  label: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  exchangeCode: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  apiKey: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  secretKey: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  password: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  isDemoAccount: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  isPaperAccount: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
  ownerId: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  updatedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  expired: z.union([ z.lazy(() => BoolFilterSchema),z.boolean() ]).optional(),
}).strict() as z.ZodType<Prisma.ExchangeAccountScalarWhereInput>;

export default ExchangeAccountScalarWhereInputSchema;
