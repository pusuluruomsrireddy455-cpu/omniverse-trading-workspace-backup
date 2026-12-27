import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFieldUpdateOperationsInputSchema } from './IntFieldUpdateOperationsInputSchema';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema } from './ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema';
import { BotUncheckedUpdateManyWithoutOwnerNestedInputSchema } from './BotUncheckedUpdateManyWithoutOwnerNestedInputSchema';

export const UserUncheckedUpdateWithoutSmartTradesInputSchema: z.ZodType<Prisma.UserUncheckedUpdateWithoutSmartTradesInput> = z.object({
  id: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  email: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  displayName: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  role: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  exchangeAccounts: z.lazy(() => ExchangeAccountUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedUpdateManyWithoutOwnerNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserUncheckedUpdateWithoutSmartTradesInput>;

export default UserUncheckedUpdateWithoutSmartTradesInputSchema;
