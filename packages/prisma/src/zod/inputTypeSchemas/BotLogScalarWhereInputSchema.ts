import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';

export const BotLogScalarWhereInputSchema: z.ZodType<Prisma.BotLogScalarWhereInput> = z.object({
  AND: z.union([ z.lazy(() => BotLogScalarWhereInputSchema),z.lazy(() => BotLogScalarWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => BotLogScalarWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => BotLogScalarWhereInputSchema),z.lazy(() => BotLogScalarWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  action: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  triggerEventType: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  context: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  error: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  startedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  endedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  botId: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
}).strict() as z.ZodType<Prisma.BotLogScalarWhereInput>;

export default BotLogScalarWhereInputSchema;
