import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutSmartTradesInputSchema } from './ExchangeAccountCreateWithoutSmartTradesInputSchema';
import { ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema } from './ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema';
import { ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema } from './ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';

export const ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema: z.ZodType<Prisma.ExchangeAccountCreateNestedOneWithoutSmartTradesInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutSmartTradesInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutSmartTradesInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => ExchangeAccountCreateOrConnectWithoutSmartTradesInputSchema).optional(),
  connect: z.lazy(() => ExchangeAccountWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateNestedOneWithoutSmartTradesInput>;

export default ExchangeAccountCreateNestedOneWithoutSmartTradesInputSchema;
