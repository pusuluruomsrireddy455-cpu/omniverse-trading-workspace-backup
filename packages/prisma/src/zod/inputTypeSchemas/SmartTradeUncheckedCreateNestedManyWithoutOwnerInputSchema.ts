import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { SmartTradeCreateWithoutOwnerInputSchema } from './SmartTradeCreateWithoutOwnerInputSchema';
import { SmartTradeUncheckedCreateWithoutOwnerInputSchema } from './SmartTradeUncheckedCreateWithoutOwnerInputSchema';
import { SmartTradeCreateOrConnectWithoutOwnerInputSchema } from './SmartTradeCreateOrConnectWithoutOwnerInputSchema';
import { SmartTradeCreateManyOwnerInputEnvelopeSchema } from './SmartTradeCreateManyOwnerInputEnvelopeSchema';
import { SmartTradeWhereUniqueInputSchema } from './SmartTradeWhereUniqueInputSchema';

export const SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema: z.ZodType<Prisma.SmartTradeUncheckedCreateNestedManyWithoutOwnerInput> = z.object({
  create: z.union([ z.lazy(() => SmartTradeCreateWithoutOwnerInputSchema),z.lazy(() => SmartTradeCreateWithoutOwnerInputSchema).array(),z.lazy(() => SmartTradeUncheckedCreateWithoutOwnerInputSchema),z.lazy(() => SmartTradeUncheckedCreateWithoutOwnerInputSchema).array() ]).optional(),
  connectOrCreate: z.union([ z.lazy(() => SmartTradeCreateOrConnectWithoutOwnerInputSchema),z.lazy(() => SmartTradeCreateOrConnectWithoutOwnerInputSchema).array() ]).optional(),
  createMany: z.lazy(() => SmartTradeCreateManyOwnerInputEnvelopeSchema).optional(),
  connect: z.union([ z.lazy(() => SmartTradeWhereUniqueInputSchema),z.lazy(() => SmartTradeWhereUniqueInputSchema).array() ]).optional(),
}).strict() as z.ZodType<Prisma.SmartTradeUncheckedCreateNestedManyWithoutOwnerInput>;

export default SmartTradeUncheckedCreateNestedManyWithoutOwnerInputSchema;
