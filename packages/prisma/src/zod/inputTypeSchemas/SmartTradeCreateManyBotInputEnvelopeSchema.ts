import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateManyBotInputSchema } from './SmartTradeCreateManyBotInputSchema';

export const SmartTradeCreateManyBotInputEnvelopeSchema: z.ZodType<Prisma.SmartTradeCreateManyBotInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => SmartTradeCreateManyBotInputSchema),z.lazy(() => SmartTradeCreateManyBotInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.SmartTradeCreateManyBotInputEnvelope>;

export default SmartTradeCreateManyBotInputEnvelopeSchema;
