import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderCreateWithoutSmartTradeInputSchema } from './OrderCreateWithoutSmartTradeInputSchema';
import { OrderUncheckedCreateWithoutSmartTradeInputSchema } from './OrderUncheckedCreateWithoutSmartTradeInputSchema';

export const OrderCreateOrConnectWithoutSmartTradeInputSchema: z.ZodType<Prisma.OrderCreateOrConnectWithoutSmartTradeInput> = z.object({
  where: z.lazy(() => OrderWhereUniqueInputSchema),
  create: z.union([ z.lazy(() => OrderCreateWithoutSmartTradeInputSchema),z.lazy(() => OrderUncheckedCreateWithoutSmartTradeInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderCreateOrConnectWithoutSmartTradeInput>;

export default OrderCreateOrConnectWithoutSmartTradeInputSchema;
