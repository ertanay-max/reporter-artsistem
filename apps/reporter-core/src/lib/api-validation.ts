/**
 * API Validation Module - Re-export from lib directory
 * This file bridges the path resolution issue between src/@/ and ../lib/
 */

export { validateSalesParams, validatePurchasesParams, buildWhereConditions } from '../../lib/api-validation';