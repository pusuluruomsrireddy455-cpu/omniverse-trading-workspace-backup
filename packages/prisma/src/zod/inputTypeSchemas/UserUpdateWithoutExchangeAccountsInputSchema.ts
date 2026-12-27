import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { SmartTradeUpdateManyWithoutOwnerNestedInputSchema } from './SmartTradeUpdateManyWithoutOwnerNestedInputSchema';
import { BotUpdateManyWithoutOwnerNestedInputSchema } from './BotUpdateManyWithoutOwnerNestedInputSchema';

export const UserUpdateWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserUpdateWithoutExchangeAccountsInput> = z.object({
  email: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  displayName: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  role: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  smartTrades: z.lazy(() => SmartTradeUpdateManyWithoutOwnerNestedInputSchema).optional(),
  bots: z.lazy(() => BotUpdateManyWithoutOwnerNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUpdateWithoutExchangeAccountsInput>;

export default UserUpdateWithoutExchangeAccountsInputSchema;
