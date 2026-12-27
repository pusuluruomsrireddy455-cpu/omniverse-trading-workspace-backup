import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogWhereInputSchema } from './BotLogWhereInputSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { DateTimeFilterSchema } from './DateTimeFilterSchema';
import { IntFilterSchema } from './IntFilterSchema';
import { BotScalarRelationFilterSchema } from './BotScalarRelationFilterSchema';
import { BotWhereInputSchema } from './BotWhereInputSchema';

export const BotLogWhereUniqueInputSchema: z.ZodType<Prisma.BotLogWhereUniqueInput> = z.object({
  id: z.number().int()
})
.and(z.object({
  id: z.number().int().optional(),
  AND: z.union([ z.lazy(() => BotLogWhereInputSchema),z.lazy(() => BotLogWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => BotLogWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => BotLogWhereInputSchema),z.lazy(() => BotLogWhereInputSchema).array() ]).optional(),
  action: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  triggerEventType: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  context: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  error: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  startedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  endedAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  createdAt: z.union([ z.lazy(() => DateTimeFilterSchema),z.coerce.date() ]).optional(),
  botId: z.union([ z.lazy(() => IntFilterSchema),z.number().int() ]).optional(),
  bot: z.union([ z.lazy(() => BotScalarRelationFilterSchema),z.lazy(() => BotWhereInputSchema) ]).optional(),
}).strict()) as z.ZodType<Prisma.BotLogWhereUniqueInput>;

export default BotLogWhereUniqueInputSchema;
