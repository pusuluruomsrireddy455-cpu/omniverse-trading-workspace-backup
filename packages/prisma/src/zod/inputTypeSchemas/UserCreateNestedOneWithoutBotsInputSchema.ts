import type { Prisma } from '@prisma/client';

import { z } from 'zod';
import { UserCreateWithoutBotsInputSchema } from './UserCreateWithoutBotsInputSchema';
import { UserUncheckedCreateWithoutBotsInputSchema } from './UserUncheckedCreateWithoutBotsInputSchema';
import { UserCreateOrConnectWithoutBotsInputSchema } from './UserCreateOrConnectWithoutBotsInputSchema';
import { UserWhereUniqueInputSchema } from './UserWhereUniqueInputSchema';

export const UserCreateNestedOneWithoutBotsInputSchema: z.ZodType<Prisma.UserCreateNestedOneWithoutBotsInput> = z.object({
  create: z.union([ z.lazy(() => UserCreateWithoutBotsInputSchema),z.lazy(() => UserUncheckedCreateWithoutBotsInputSchema) ]).optional(),
  connectOrCreate: z.lazy(() => UserCreateOrConnectWithoutBotsInputSchema).optional(),
  connect: z.lazy(() => UserWhereUniqueInputSchema).optional()
}).strict() as z.ZodType<Prisma.UserCreateNestedOneWithoutBotsInput>;

export default UserCreateNestedOneWithoutBotsInputSchema;
