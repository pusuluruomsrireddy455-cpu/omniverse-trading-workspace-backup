import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';
import { ExchangeAccountCreateWithoutOrdersInputSchema } from './ExchangeAccountCreateWithoutOrdersInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOrdersInputSchema } from './ExchangeAccountUncheckedCreateWithoutOrdersInputSchema';

export const ExchangeAccountCreateOrConnectWithoutOrdersInputSchema: z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutOrdersInput> = z.object({
  where: z.lazy(() => ExchangeAccountWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOrdersInputSchema) ]),
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateOrConnectWithoutOrdersInput>;

export default ExchangeAccountCreateOrConnectWithoutOrdersInputSchema;
