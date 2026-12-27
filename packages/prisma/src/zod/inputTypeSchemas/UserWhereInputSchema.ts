import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFilterSchema } from './IntFilterSchema';
import { StringFilterSchema } from './StringFilterSchema';
import { StringNullableFilterSchema } from './StringNullableFilterSchema';
import { ExchangeAccountListRelationFilterSchema } from './ExchangeAccountListRelationFilterSchema';
import { SmartTradeListRelationFilterSchema } from './SmartTradeListRelationFilterSchema';
import { BotListRelationFilterSchema } from './BotListRelationFilterSchema';

export const UserWhereInputSchema: z.ZodType<Prisma.UserWhereInput> = z.object({
  AND: z.union([ z.lazy(() => UserWhereInputSchema),z.lazy(() => UserWhereInputSchema).array() ]).optional(),
  OR: z.lazy(() => UserWhereInputSchema).array().optional(),
  NOT: z.union([ z.lazy(() => UserWhereInputSchema),z.lazy(() => UserWhereInputSchema).array() ]).optional(),
  id: z.union([ z.lazy(() => IntFilterSchema),z.number() ]).optional(),
  email: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  displayName: z.union([ z.lazy(() => StringNullableFilterSchema),z.string() ]).optional().nullable(),
  role: z.union([ z.lazy(() => StringFilterSchema),z.string() ]).optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountListRelationFilterSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeListRelationFilterSchema).optional(),
  bots: z.lazy(() => BotListRelationFilterSchema).optional()
}).strict() as z.ZodType<Prisma.UserWhereInput>;

export default UserWhereInputSchema;
