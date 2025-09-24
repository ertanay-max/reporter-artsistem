/**
 * Database Module - Re-export from lib directory
 * This file bridges the path resolution issue between src/@/ and ../lib/
 */

export { executeQuery, executeQuerySingle } from '../../lib/database';