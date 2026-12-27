import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { BoolFieldUpdateOperationsInputSchema } from './BoolFieldUpdateOperationsInputSchema';
import { DateTimeFieldUpdateOperationsInputSchema } from './DateTimeFieldUpdateOperationsInputSchema';
import { UserUpdateOneRequiredWithoutExchangeAccountsNestedInputSchema } from './UserUpdateOneRequiredWithoutExchangeAccountsNestedInputSchema';
import { SmartTradeUpdateManyWithoutExchangeAccountNestedInputSchema } from './SmartTradeUpdateManyWithoutExchangeAccountNestedInputSchema';
import { OrderUpdateManyWithoutExchangeAccountNestedInputSchema } from './OrderUpdateManyWithoutExchangeAccountNestedInputSchema';
import { BotUpdateManyWithoutExchangeAccountNestedInputSchema } from './BotUpdateManyWithoutExchangeAccountNestedInputSchema';
import { BotUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema } from './BotUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema';

export const ExchangeAccountUpdateInputSchema: z.ZodType<Prisma.ExchangeAccountUpdateInput> = z.object({
  name: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  label: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  exchangeCode: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  apiKey: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  secretKey: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  password: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  isDemoAccount: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  isPaperAccount: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  createdAt: z.union([ z.coerce.date(),z.lazy(() => DateTimeFieldUpdateOperationsInputSchema) ]).optional(),
  updatedAt: z.union([ z.coerce.date(),z.lazy(() => DateTimeFieldUpdateOperationsInputSchema) ]).optional(),
  expired: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  owner: z.lazy(() => UserUpdateOneRequiredWithoutExchangeAccountsNestedInputSchema).optional(),
  smartTrades: z.lazy(() => SmartTradeUpdateManyWithoutExchangeAccountNestedInputSchema).optional(),
  orders: z.lazy(() => OrderUpdateManyWithoutExchangeAccountNestedInputSchema).optional(),
  primaryBots: z.lazy(() => BotUpdateManyWithoutExchangeAccountNestedInputSchema).optional(),
  bots: z.lazy(() => BotUpdateManyWithoutAdditionalExchangeAccountsNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountUpdateInput>;

export default ExchangeAccountUpdateInputSchema;
