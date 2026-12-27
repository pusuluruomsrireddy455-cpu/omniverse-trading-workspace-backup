import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFieldUpdateOperationsInputSchema } from './IntFieldUpdateOperationsInputSchema';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema } from './SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema';
import { BotUncheckedUpdateManyWithoutOwnerNestedInputSchema } from './BotUncheckedUpdateManyWithoutOwnerNestedInputSchema';

export const UserUncheckedUpdateWithoutExchangeAccountsInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutExchangeAccountsInput> = z.object({
  id: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  email: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  displayName: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  role: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUncheckedUpdateWithoutExchangeAccountsInput>;

export default UserUncheckedUpdateWithoutExchangeAccountsInputSchema;
