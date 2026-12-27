import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateManyExchangeAccountInputSchema } from './OrderCreateManyExchangeAccountInputSchema';

export const OrderCreateManyExchangeAccountInputEnvelopeSchema: z.ZodType<Prisma.OrderCreateManyExchangeAccountInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => OrderCreateManyExchangeAccountInputSchema),z.lazy(() => OrderCreateManyExchangeAccountInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.OrderCreateManyExchangeAccountInputEnvelope>;

export default OrderCreateManyExchangeAccountInputEnvelopeSchema;
