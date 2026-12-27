import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateManyOwnerInputSchema } from './SmartTradeCreateManyOwnerInputSchema';

export const SmartTradeCreateManyOwnerInputEnvelopeSchema: z.ZodType<Prisma.SmartTradeCreateManyOwnerInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => SmartTradeCreateManyOwnerInputSchema),z.lazy(() => SmartTradeCreateManyOwnerInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateManyOwnerInputEnvelope>;

export default SmartTradeCreateManyOwnerInputEnvelopeSchema;
