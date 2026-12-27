import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserCreateWithoutSmartTradesInputSchema } from './UserCreateWithoutSmartTradesInputSchema';
import { UserUncheckedCreateWithoutSmartTradesInputSchema } from './UserUncheckedCreateWithoutSmartTradesInputSchema';
import { UserCreateOrConnectWithoutSmartTradesInputSchema } from './UserCreateOrConnectWithoutSmartTradesInputSchema';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';

export const UserCreateNestedOneWithoutSmartTradesInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutSmartTradesInput> = z.object({
  create: z.union([ z.lazy(() => UserCreateWithoutSmartTradesInputSchema),z.lazy(() => UserUncheckedCreateWithoutSmartTradesInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutSmartTradesInputSchema).optional(),
  connect: z.lazy(() => UserWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserCreateNestedOneWithoutSmartTradesInput>;

export default UserCreateNestedOneWithoutSmartTradesInputSchema;
