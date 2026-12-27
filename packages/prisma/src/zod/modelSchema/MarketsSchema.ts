import { z } from 'zod';

/////////////////////////////////////////
// MARKETS SCHEMA
/////////////////////////////////////////

export const MarketsSchema = z.object({
  exchangeCode: z.string(),
  markets: z.string(),
  updatedAt: z.coerce.date(),
})

export type Markets = z.infer<typeof MarketsSchema>

export default MarketsSchema;
