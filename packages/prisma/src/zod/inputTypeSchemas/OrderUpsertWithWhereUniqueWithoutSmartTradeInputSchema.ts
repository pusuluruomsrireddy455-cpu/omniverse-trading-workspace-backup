import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderUpdateWithoutSmartTradeInputSchema } from './OrderUpdateWithoutSmartTradeInputSchema';
import { OrderUncheckedUpdateWithoutSmartTradeInputSchema } from './OrderUncheckedUpdateWithoutSmartTradeInputSchema';
import { OrderCreateWithoutSmartTradeInputSchema } from './OrderCreateWithoutSmartTradeInputSchema';
import { OrderUncheckedCreateWithoutSmartTradeInputSchema } from './OrderUncheckedCreateWithoutSmartTradeInputSchema';

export const OrderUpsertWithWhereUniqueWithoutSmartTradeInputSchema: z.ZodType<Prisma.OrderUpsertWithWhereUniqueWithoutSmartTradeInput> = z.object({
  where: z.lazy(() => OrderWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => OrderUpdateWithoutSmartTradeInputSchema),z.lazy(() => OrderUncheckedUpdateWithoutSmartTradeInputSchema) ]),
  create: z.union([ z.lazy(() => OrderCreateWithoutSmartTradeInputSchema),z.lazy(() => OrderUncheckedCreateWithoutSmartTradeInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderUpsertWithWhereUniqueWithoutSmartTradeInput>;

export default OrderUpsertWithWhereUniqueWithoutSmartTradeInputSchema;
