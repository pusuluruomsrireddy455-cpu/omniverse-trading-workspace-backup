import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateManyExchangeAccountInputSchema } from './SmartTradeCreateManyExchangeAccountInputSchema';

export const SmartTradeCreateManyExchangeAccountInputEnvelopeSchema: z.ZodType<Prisma.SmartTradeCreateManyExchangeAccountInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => SmartTradeCreateManyExchangeAccountInputSchema),z.lazy(() => SmartTradeCreateManyExchangeAccountInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateManyExchangeAccountInputEnvelope>;

export default SmartTradeCreateManyExchangeAccountInputEnvelopeSchema;
