import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { IntFieldUpdateOperationsInputSchema } from './IntFieldUpdateOperationsInputSchema';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { BoolFieldUpdateOperationsInputSchema } from './BoolFieldUpdateOperationsInputSchema';
import { DateTimeFieldUpdateOperationsInputSchema } from './DateTimeFieldUpdateOperationsInputSchema';
import { SmartTradeUncheckedUpdateManyWithoutBotNestedInputSchema } from './SmartTradeUncheckedUpdateManyWithoutBotNestedInputSchema';
import { ExchangeAccountUncheckedUpdateManyWithoutBotsNestedInputSchema } from './ExchangeAccountUncheckedUpdateManyWithoutBotsNestedInputSchema';
import { BotLogUncheckedUpdateManyWithoutBotNestedInputSchema } from './BotLogUncheckedUpdateManyWithoutBotNestedInputSchema';

export const BotUncheckedUpdateInputSchema: z.ZodType<Prisma.BotUncheckedUpdateInput> = z.object({
  id: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  type: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  name: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  label: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  symbol: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  enabled: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  logging: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  template: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  timeframe: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  processing: z.union([ z.boolean(),z.lazy(() => BoolFieldUpdateOperationsInputSchema) ]).optional(),
  createdAt: z.union([ z.coerce.date(),z.lazy(() => DateTimeFieldUpdateOperationsInputSchema) ]).optional(),
  settings: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  state: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  exchangeAccountId: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  ownerId: z.union([ z.number().int(),z.lazy(() => IntFieldUpdateOperationsInputSchema) ]).optional(),
  smartTrades: z.lazy(() => SmartTradeUncheckedUpdateManyWithoutBotNestedInputSchema).optional(),
  additionalExchangeAccounts: z.lazy(() => ExchangeAccountUncheckedUpdateManyWithoutBotsNestedInputSchema).optional(),
  logs: z.lazy(() => BotLogUncheckedUpdateManyWithoutBotNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotUncheckedUpdateInput>;

export default BotUncheckedUpdateInputSchema;
