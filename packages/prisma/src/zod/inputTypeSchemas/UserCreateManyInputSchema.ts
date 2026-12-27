import type { Prisma } from '@prisma/client';

import { z } from 'zod';

export const UserCreateManyInputSchema: z.ZodType<Prisma.UserCreateManyInput> = z.object({
  id: z.number().int().optional(),
  email: z.string(),
  displayName: z.string().optional().nullable(),
  role: z.string().optional()
}).strict() as z.ZodType<Prisma.UserCreateManyInput>;

export default UserCreateManyInputSchema;
