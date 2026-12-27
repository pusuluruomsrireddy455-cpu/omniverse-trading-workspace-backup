import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';
import { OrderUpdateWithoutExchangeAccountInputSchema } from './OrderUpdateWithoutExchangeAccountInputSchema';
import { OrderUncheckedUpdateWithoutExchangeAccountInputSchema } from './OrderUncheckedUpdateWithoutExchangeAccountInputSchema';
import { OrderCreateWithoutExchangeAccountInputSchema } from './OrderCreateWithoutExchangeAccountInputSchema';
import { OrderUncheckedCreateWithoutExchangeAccountInputSchema } from './OrderUncheckedCreateWithoutExchangeAccountInputSchema';

export const OrderUpsertWithWhereUniqueWithoutExchangeAccountInputSchema: z.ZodType<Prisma.OrderUpsertWithWhereUniqueWithoutExchangeAccountInput> = z.object({
  where: z.lazy(() => OrderWhereUniqueInputSchema),
  update: z.union([ z.lazy(() => OrderUpdateWithoutExchangeAccountInputSchema),z.lazy(() => OrderUncheckedUpdateWithoutExchangeAccountInputSchema) ]),
  create: z.union([ z.lazy(() => OrderCreateWithoutExchangeAccountInputSchema),z.lazy(() => OrderUncheckedCreateWithoutExchangeAccountInputSchema) ]),
}).strict() as z.ZodType<Prisma.OrderUpsertWithWhereUniqueWithoutExchangeAccountInput>;

export default OrderUpsertWithWhereUniqueWithoutExchangeAccountInputSchema;
