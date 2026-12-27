import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { OrderCreateWithoutSmartTradeInputSchema } from './OrderCreateWithoutSmartTradeInputSchema';
import { OrderUncheckedCreateWithoutSmartTradeInputSchema } from './OrderUncheckedCreateWithoutSmartTradeInputSchema';
import { OrderCreateOrConnectWithoutSmartTradeInputSchema } from './OrderCreateOrConnectWithoutSmartTradeInputSchema';
import { OrderCreateManySmartTradeInputEnvelopeSchema } from './OrderCreateManySmartTradeInputEnvelopeSchema';
import { OrderWhereUniqueInputSchema } from './OrderWhereUniqueInputSchema';

export const OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema: z.ZodType<Prisma.OrderUncheckedCreateNestedManyWithoutSmartTradeInput> = z.object({
  create: z.union([ z.lazy(() => OrderCreateWithoutSmartTradeInputSchema),z.lazy(() => OrderCreateWithoutSmartTradeInputSchema).array(),z.lazy(() => OrderUncheckedCreateWithoutSmartTradeInputSchema),z.lazy(() => OrderUncheckedCreateWithoutSmartTradeInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => OrderCreateOrConnectWithoutSmartTradeInputSchema),z.lazy(() => OrderCreateOrConnectWithoutSmartTradeInputSchema).array() ]).optional(),
  createMany: z.lazy(() => OrderCreateManySmartTradeInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => OrderWhereUniqueInputSchema),z.lazy(() => OrderWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.OrderUncheckedCreateNestedManyWithoutSmartTradeInput>;

export default OrderUncheckedCreateNestedManyWithoutSmartTradeInputSchema;
