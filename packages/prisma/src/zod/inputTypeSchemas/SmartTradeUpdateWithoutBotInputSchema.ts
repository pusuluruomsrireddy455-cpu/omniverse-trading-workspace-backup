import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { StringFieldUpdateOperationsInputSchema } from './StringFieldUpdateOperationsInputSchema';
import { NullableStringFieldUpdateOperationsInputSchema } from './NullableStringFieldUpdateOperationsInputSchema';
import { DateTimeFieldUpdateOperationsInputSchema } from './DateTimeFieldUpdateOperationsInputSchema';
import { OrderUpdateManyWithoutSmartTradeNestedInputSchema } from './OrderUpdateManyWithoutSmartTradeNestedInputSchema';
import { ExchangeAccountUpdateOneRequiredWithoutSmartTradesNestedInputSchema } from './ExchangeAccountUpdateOneRequiredWithoutSmartTradesNestedInputSchema';
import { UserUpdateOneRequiredWithoutSmartTradesNestedInputSchema } from './UserUpdateOneRequiredWithoutSmartTradesNestedInputSchema';

export const SmartTradeUpdateWithoutBotInputSchema: z.ZodType<Prisma.SmartTradeUpdateWithoutBotInput> = z.object({
  type: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  entryType: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  takeProfitType: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  symbol: z.union([ z.string(),z.lazy(() => StringFieldUpdateOperationsInputSchema) ]).optional(),
  ref: z.union([ z.string(),z.lazy(() => NullableStringFieldUpdateOperationsInputSchema) ]).optional().nullable(),
  createdAt: z.union([ z.coerce.date(),z.lazy(() => DateTimeFieldUpdateOperationsInputSchema) ]).optional(),
  updatedAt: z.union([ z.coerce.date(),z.lazy(() => DateTimeFieldUpdateOperationsInputSchema) ]).optional(),
  orders: z.lazy(() => OrderUpdateManyWithoutSmartTradeNestedInputSchema).optional(),
  exchangeAccount: z.lazy(() => ExchangeAccountUpdateOneRequiredWithoutSmartTradesNestedInputSchema).optional(),
  owner: z.lazy(() => UserUpdateOneRequiredWithoutSmartTradesNestedInputSchema).optional()
}).strict() as z.ZodType<Prisma.SmartTradeUpdateWithoutBotInput>;

export default SmartTradeUpdateWithoutBotInputSchema;
