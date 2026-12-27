import { z } from 'zod';

/////////////////////////////////////////
// PAPER ASSET SCHEMA
/////////////////////////////////////////

export const PaperAssetSchema = z.object({
  currency: z.string(),
  balance: z.number(),
})

export type PaperAsset = z.infer<typeof PaperAssetSchema>

export default PaperAssetSchema;
