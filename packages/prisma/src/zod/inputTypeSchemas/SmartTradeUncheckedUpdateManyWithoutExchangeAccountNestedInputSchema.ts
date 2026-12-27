import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutExchangeAccountInputSchema } from './SmartTradeCreateWithoutExchangeAccountInputSchema';
import { SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema } from './SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema';
import { SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema } from './SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema';
import { SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInputSchema } from './SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInputSchema';
import { SmartTradeCreateManyExchangeAccountInputEnvelopeSchema } from './SmartTradeCreateManyExchangeAccountInputEnvelopeSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInputSchema } from './SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInputSchema';
import { SmartTradeUpdateManyWithWhereWithoutExchangeAccountInputSchema } from './SmartTradeUpdateManyWithWhereWithoutExchangeAccountInputSchema';
import { SmartTradeScalarWhereInputSchema } from './SmartTradeScalarWhereInputSchema';

export const SmartTradeUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema: z.ZodType<Prisma.SmartTradeUncheckedUpdateManyWithoutExchangeAccountNestedInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeCreateWithoutExchangeAccountInputSchema).array(),z.lazy(() => SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutExchangeAccountInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeCreateOrConnectWithoutExchangeAccountInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUpsertWithWhereUniqueWithoutExchangeAccountInputSchema).array() ]).optional(),
  createMany: z.lazy(() => SmartTradeCreateManyExchangeAccountInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUpdateWithWhereUniqueWithoutExchangeAccountInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => SmartTradeUpdateManyWithWhereWithoutExchangeAccountInputSchema),z.lazy(() => SmartTradeUpdateManyWithWhereWithoutExchangeAccountInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => SmartTradeScalarWhereInputSchema),z.lazy(() => SmartTradeScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedUpdateManyWithoutExchangeAccountNestedInput>;

export default SmartTradeUncheckedUpdateManyWithoutExchangeAccountNestedInputSchema;
