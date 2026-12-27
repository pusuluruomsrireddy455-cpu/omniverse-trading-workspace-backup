import { z } from 'zod';

/////////////////////////////////////////
// EXCHANGE ACCOUNT SCHEMA
/////////////////////////////////////////

export const ExchangeAccountSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  label: z.string().nullable(),
  exchangeCode: z.string(),
  apiKey: z.string(),
  secretKey: z.string(),
  password: z.string().nullable(),
  isDemoAccount: z.boolean(),
  isPaperAccount: z.boolean(),
  ownerId: z.number().int(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  expired: z.boolean(),
})

export type ExchangeAccount = z.infer<typeof ExchangeAccountSchema>

export default ExchangeAccountSchema;
