import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { ExchangeAccountCreateWithoutOrdersInputSchema } from './ExchangeAccountCreateWithoutOrdersInputSchema';
import { ExchangeAccountUncheckedCreateWithoutOrdersInputSchema } from './ExchangeAccountUncheckedCreateWithoutOrdersInputSchema';
import { ExchangeAccountCreateOrConnectWithoutOrdersInputSchema } from './ExchangeAccountCreateOrConnectWithoutOrdersInputSchema';
import { ExchangeAccountWhereUniqueInputSchema } from './ExchangeAccountWhereUniqueInputSchema';

export const ExchangeAccountCreateNestedOneWithoutOrdersInputSchema: z.ZodType<Prisma.ExchangeAccountCreateNestedOneWithoutOrdersInput> = z.object({
  create: z.union([ z.lazy(() => ExchangeAccountCreateWithoutOrdersInputSchema),z.lazy(() => ExchangeAccountUncheckedCreateWithoutOrdersInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => ExchangeAccountCreateOrConnectWithoutOrdersInputSchema).optional(),
  connect: z.lazy(() => ExchangeAccountWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.ExchangeAccountCreateNestedOneWithoutOrdersInput>;

export default ExchangeAccountCreateNestedOneWithoutOrdersInputSchema;
