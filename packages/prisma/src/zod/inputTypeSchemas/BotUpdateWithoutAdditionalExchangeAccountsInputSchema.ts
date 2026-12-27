import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { BoolFieldUpdateOperationsInputSchema } from './BoolFieldUpdateOperationsInputSchema';
import { DateTimeFieldUpdateOperationsInputSchema } from './DateTimeFieldUpdateOperationsInputSchema';
import { SmartTradeUpdateManyWithoutBotNestedInputSchema } from './SmartTradeUpdateManyWithoutBotNestedInputSchema';
import { ExchangeAccountUpdateOneRequiredWithoutPrimaryBotsNestedInputSchema } from './ExchangeAccountUpdateOneRequiredWithoutPrimaryBotsNestedInputSchema';
import { UserUpdateOneRequiredWithoutBotsNestedInputSchema } from './UserUpdateOneRequiredWithoutBotsNestedInputSchema';
import { BotLogUpdateManyWithoutBotNestedInputSchema } from './BotLogUpdateManyWithoutBotNestedInputSchema';

export const BotUpdateWithoutAdditionalExchangeAccountsInputSchema: z.ZodType<Prisma.BotUpdateWithoutAdditionalExchangeAccountsInput> = z.object({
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
  smartTrades: z.lazy(() => SmartTradeUpdateManyWithoutBotNestedInputSchema).optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountUpdateOneRequiredWithoutPrimaryBotsNestedInputSchema).optional(),
  owner: z.lazy(() => UserUpdateOneRequiredWithoutBotsNestedInputSchema).optional(),
  logs: z.lazy(() => BotLogUpdateManyWithoutBotNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.BotUpdateWithoutAdditionalExchangeAccountsInput>;

export default BotUpdateWithoutAdditionalExchangeAccountsInputSchema;
