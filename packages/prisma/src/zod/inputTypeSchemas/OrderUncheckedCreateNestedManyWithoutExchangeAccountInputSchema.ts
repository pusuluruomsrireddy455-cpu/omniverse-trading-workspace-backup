import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateWithoutExchangeAccountInputSchema } from './OrderCreateWithoutExchangeAccountInputSchema';
import { OrderUncheckedCreateWithoutExchangeAccountInputSchema } from './OrderUncheckedCreateWithoutExchangeAccountInputSchema';
import { OrderCreateOrConnectWithoutExchangeAccountInputSchema } from './OrderCreateOrConnectWithoutExchangeAccountInputSchema';
import { OrderCreateManyExchangeAccountInputEnvelopeSchema } from './OrderCreateManyExchangeAccountInputEnvelopeSchema';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';

export const OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema: z.ZodType<Prisma.OrderUncheckedCreateNestedManyWithoutExchangeAccountInput> = z.object({
  create: z.union([ z.lazy(() => OrderCreateWithoutExchangeAccountInputSchema),z.lazy(() => OrderCreateWithoutExchangeAccountInputSchema).array(),z.lazy(() => OrderUncheckedCreateWithoutExchangeAccountInputSchema),z.lazy(() => OrderUncheckedCreateWithoutExchangeAccountInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => OrderCreateOrConnectWithoutExchangeAccountInputSchema),z.lazy(() => OrderCreateOrConnectWithoutExchangeAccountInputSchema).array() ]).optional(),
  createMany: z.lazy(() => OrderCreateManyExchangeAccountInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.OrderUncheckedCreateNestedManyWithoutExchangeAccountInput>;

export default OrderUncheckedCreateNestedManyWithoutExchangeAccountInputSchema;
