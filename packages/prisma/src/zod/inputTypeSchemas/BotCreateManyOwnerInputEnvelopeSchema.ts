import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { BotCreateManyOwnerInputSchema } from './BotCreateManyOwnerInputSchema';

export const BotCreateManyOwnerInputEnvelopeSchema: z.ZodType<Prisma.BotCreateManyOwnerInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => BotCreateManyOwnerInputSchema),z.lazy(() => BotCreateManyOwnerInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.BotCreateManyOwnerInputEnvelope>;

export default BotCreateManyOwnerInputEnvelopeSchema;
