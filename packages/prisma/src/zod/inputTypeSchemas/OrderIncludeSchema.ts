import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { ExchangeAccountArgsSchema } from "../outputTypeSchemas/ExchangeAccountArgsSchema"
import { SmartTradeArgsSchema } from "../outputTypeSchemas/SmartTradeArgsSchema"

export const OrderIncludeSchema: z.ZodType<Prisma.OrderInclude> = z.object({
  exchangeAccount: z.union([z.boolean(),z.lazy(() => ExchangeAccountArgsSchema)]).optional(),
  smartTrade: z.union([z.boolean(),z.lazy(() => SmartTradeArgsSchema)]).optional(),
}).strict()

export default OrderIncludeSchema;
