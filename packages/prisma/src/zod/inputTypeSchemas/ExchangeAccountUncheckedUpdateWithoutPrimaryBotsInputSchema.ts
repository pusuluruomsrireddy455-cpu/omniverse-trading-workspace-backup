import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFieldUpdateOperationsInputSchema } from './IntFieldUpdateOperationsInputSchema';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { BoolFieldUpdateOperationsInputSchema } from './BoolFieldUpdateOperationsInputSchema';
import { DateTimeFieldUpdateOperationsInputSchema } from './DateTimeFieldUpdateOperationsInputSchema';
import { SmartTradeUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema } from './SmartTradeUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema';
import { OrderUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema } from './OrderUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema';
import { BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema } from './BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema';

export const ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema: z.ZodType<Prisma.ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInput> = z.object({
  id: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  name: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  label: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  exchangeCode: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  apiKey: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  secretKey: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  password: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  isDemoAccount: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  isPaperAccount: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  ownerId: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  createdAt: z.union([ z.coerce.date(),z.lazy(() => DateTimeFieldUpdateOperationsInputSchema) ]).optional(),
  updatedAt: z.union([ z.coerce.date(),z.lazy(() => DateTimeFieldUpdateOperationsInputSchema) ]).optional(),
  expired: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema).optional(),
  orders: z.lazy(() => OrderUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema).optional(),
  bots: z.lazy(() => BotUncheckedUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInput>;

export default ExchangeAccountUncheckedUpdateWithoutPrimaryBotsInputSchema;
