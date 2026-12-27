import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFieldUpdateOperationsInputSchema } from './IntFieldUpdateOperationsInputSchema';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema } from './ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema';
import { SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema } from './SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema';
import { BotUncheckedUpdateManyWithoutOwnerNestedInputSchema } from './BotUncheckedUpdateManyWithoutOwnerNestedInputSchema';

export const UserUncheckedUpdateInputSchema: z.ZodType<Prisma.UserUncheckedUpdateInput> = z.object({
  id: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  email: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  displayName: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  role: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUncheckedUpdateInput>;

export default UserUncheckedUpdateInputSchema;
