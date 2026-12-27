import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotLogCreateManyBotInputSchema } from './BotLogCreateManyBotInputSchema';

export const BotLogCreateManyBotInputEnvelopeSchema: z.ZodType<Prisma.BotLogCreateManyBotInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => BotLogCreateManyBotInputSchema),z.lazy(() => BotLogCreateManyBotInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.BotLogCreateManyBotInputEnvelope>;

export default BotLogCreateManyBotInputEnvelopeSchema;
