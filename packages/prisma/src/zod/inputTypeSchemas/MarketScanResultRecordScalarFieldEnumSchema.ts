import { z } from 'zod';

export const MarketScanResultRecordScalarFieldEnumSchema = z.enum(['id','scanId','symbol','assetClass','exchange','marketStatus','price','currency','changePct','volatilityPct','volumeRatio','trend','unusualVolume','provider','classification','scannedAt']);

export default MarketScanResultRecordScalarFieldEnumSchema;
