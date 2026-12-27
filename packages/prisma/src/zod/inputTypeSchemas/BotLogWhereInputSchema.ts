import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { BotScalarRelationFilterSchema } from './BotScalarRelationFilterSchema';
import { BotWhereInputSchema } from './BotWhereInputSchema';

export const BotLogWhereInputSchema: z.ZodType<Prisma.BotLogWhereInput> = z.object({
  AND: z.union([ z.lazy(() => BotLogWhereInputSchema),z.lazy(() => BotLogWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => BotLogWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => BotLogWhereInputSchema),z.lazy(() => BotLogWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  action: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  triggerEventType: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  context: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  error: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  startedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  endedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  botId: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  bot: z.union([ z.lazy(() => BotScalarRelationFilterSchema),z.lazy(() => BotWhereInputSchema) ]).optional(),
}).strict() as z.ZodType<Prisma.BotLogWhereInput>;

export default BotLogWhereInputSchema;
