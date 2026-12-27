import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateManyExchangeAccountInputSchema } from './BotCreateManyExchangeAccountInputSchema';

export const BotCreateManyExchangeAccountInputEnvelopeSchema: z.ZodType<Prisma.BotCreateManyExchangeAccountInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => BotCreateManyExchangeAccountInputSchema),z.lazy(() => BotCreateManyExchangeAccountInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.BotCreateManyExchangeAccountInputEnvelope>;

export default BotCreateManyExchangeAccountInputEnvelopeSchema;
