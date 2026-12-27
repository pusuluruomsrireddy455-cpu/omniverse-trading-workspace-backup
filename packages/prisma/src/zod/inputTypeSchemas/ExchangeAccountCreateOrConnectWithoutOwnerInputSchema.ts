import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountCreateWithoutOwnerInputSchema } from './ExchangeAccountCreateWithoutOwnerInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOwnerInputSchema } from './ExchangeAccountUncheckedCreateWithoutOwnerInputSchema';

export const ExchangeAccountCreateOrConnectWithoutOwnerInputSchema: z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutOwnerInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOwnerInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOwnerInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutOwnerInput>;

export default ExchangeAccountCreateOrConnectWithoutOwnerInputSchema;
