import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateManySmartTradeInputSchema } from './OrderCreateManySmartTradeInputSchema';

export const OrderCreateManySmartTradeInputEnvelopeSchema: z.ZodType<Prisma.OrderCreateManySmartTradeInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => OrderCreateManySmartTradeInputSchema),z.lazy(() => OrderCreateManySmartTradeInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.OrderCreateManySmartTradeInputEnvelope>;

export default OrderCreateManySmartTradeInputEnvelopeSchema;
