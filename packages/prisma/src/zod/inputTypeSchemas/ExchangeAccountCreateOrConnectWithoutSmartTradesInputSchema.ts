import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountCreateWithoutSmartTradesInputSchema } from './ExchangeAccountCreateWithoutSmartTradesInputSchema';
import { ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema } from './ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema';

export const ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema: z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutSmartTradesInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutSmartTradesInput>;

export default ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema;
