import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderCreateWithoutExchangeAccountInputSchema } from './OrderCreateWithoutExchangeAccountInputSchema';
import { OrderUncheckedCreateWithoutExchangeAccountInputSchema } from './OrderUncheckedCreateWithoutExchangeAccountInputSchema';

export const OrderCreateOrConnectWithoutExchangeAccountInputSchema: z.ZodType<Prisma.OrderCreateOrConnectWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => OrderWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => OrderCreateWithoutExchangeAccountInputSchema),z.lazy(() => OrderUncheckedCreateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderCreateOrConnectWithoutExchangeAccountInput>;

export default OrderCreateOrConnectWithoutExchangeAccountInputSchema;
