import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutOwnerInputSchema } from './SmartTradeCreateWithoutOwnerInputSchema';
import { SmartTradeUncheckedCreateWithoutOwnerInputSchema } from './SmartTradeUncheckedCreateWithoutOwnerInputSchema';
import { SmartTradeCreateOrConnectWithoutOwnerInputSchema } from './SmartTradeCreateOrConnectWithoutOwnerInputSchema';
import { SmartTradeUpsertWithWhereUniqueWithoutOwnerInputSchema } from './SmartTradeUpsertWithWhereUniqueWithoutOwnerInputSchema';
import { SmartTradeCreateManyOwnerInputEnvelopeSchema } from './SmartTradeCreateManyOwnerInputEnvelopeSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';
import { SmartTradeUpdateWithWhereUniqueWithoutOwnerInputSchema } from './SmartTradeUpdateWithWhereUniqueWithoutOwnerInputSchema';
import { SmartTradeUpdateManyWithWhereWithoutOwnerInputSchema } from './SmartTradeUpdateManyWithWhereWithoutOwnerInputSchema';
import { SmartTradeScalarWhereInputSchema } from './SmartTradeScalarWhereInputSchema';

export const SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema: z.ZodType<Prisma.SmartTradeUncheckedUpdateManyWithoutOwnerNestedInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOwnerInputSchema),z.lazy(() => SmartTradeCreateWithoutOwnerInputSchema).array(),z.lazy(() => SmartTradeUncheckedCreateWithoutOwnerInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOwnerInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => SmartTradeCreateOrConnectWithoutOwnerInputSchema),z.lazy(() => SmartTradeCreateOrConnectWithoutOwnerInputSchema).array() ]).optional(),
  upsert: z.union([ z.lazy(() => SmartTradeUpsertWithWhereUniqueWithoutOwnerInputSchema),z.lazy(() => SmartTradeUpsertWithWhereUniqueWithoutOwnerInputSchema).array() ]).optional(),
  createMany: z.lazy(() => SmartTradeCreateManyOwnerInputEnvelopeSchema).optional(),
  set: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  disconnect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  delete: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  connect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
  update: z.union([ z.lazy(() => SmartTradeUpdateWithWhereUniqueWithoutOwnerInputSchema),z.lazy(() => SmartTradeUpdateWithWhereUniqueWithoutOwnerInputSchema).array() ]).optional(),
  updateMany: z.union([ z.lazy(() => SmartTradeUpdateManyWithWhereWithoutOwnerInputSchema),z.lazy(() => SmartTradeUpdateManyWithWhereWithoutOwnerInputSchema).array() ]).optional(),
  deleteMany: z.union([ z.lazy(() => SmartTradeScalarWhereInputSchema),z.lazy(() => SmartTradeScalarWhereInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedUpdateManyWithoutOwnerNestedInput>;

export default SmartTradeUncheckedUpdateManyWithoutOwnerNestedInputSchema;
