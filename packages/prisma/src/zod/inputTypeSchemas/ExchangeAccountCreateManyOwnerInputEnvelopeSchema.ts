import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateManyOwnerInputSchema } from './ExchangeAccountCreateManyOwnerInputSchema';

export const ExchangeAccountCreateManyOwnerInputEnvelopeSchema: z.ZodType<Prisma.ExchangeAccountCreateManyOwnerInputEnvelope> = z.object({
  data: z.union([ z.lazy(() => ExchangeAccountCreateManyOwnerInputSchema),z.lazy(() => ExchangeAccountCreateManyOwnerInputSchema).array() ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateManyOwnerInputEnvelope>;

export default ExchangeAccountCreateManyOwnerInputEnvelopeSchema;
