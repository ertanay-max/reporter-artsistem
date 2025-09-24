import { BaseSyncHandler } from './base-sync-handler';
import { ERPApiClient } from '../clients/erp-client';
import { DatabaseService } from '../database/database-service';
import { ERPApiResponse, PaginationParams } from '../types';
import { logger } from '../utils/logger';

export interface StokItem {
  sto_kod: string;
  sto_isim: string;
  sto_uretici_kodu?: string;
  bar_kodu?: string;
  sto_marka?: string;
  sto_doviz_cinsi?: string;
  sto_urun_sorkod?: string;
  sto_kat1_adi?: string;
  sto_kat2_adi?: string;
  sto_kat3_adi?: string;
}

export class StokSyncHandler extends BaseSyncHandler<StokItem> {
  private databaseService: DatabaseService;

  constructor(
    erpClient: ERPApiClient,
    databaseService: DatabaseService,
    chunkSize: number = 200
  ) {
    super('stoklar', erpClient, chunkSize);
    this.databaseService = databaseService;
  }

  protected async fetchData(
    pagination: PaginationParams,
    filters?: any
  ): Promise<ERPApiResponse<StokItem>> {
    try {
      logger.debug(`Fetching STOKLAR data page ${pagination.page}`, {
        pagination,
        filters,
      });

      const response = await this.erpClient.fetchData<StokItem>(
        'stoklar',
        pagination,
        filters
      );

      logger.debug(`Fetched ${response.data?.length || 0} STOKLAR records`, {
        page: pagination.page,
        totalRecords: response.totalRecords,
      });

      return response;
    } catch (error) {
      logger.error('Failed to fetch STOKLAR data from ERP', {
        error: error.message,
        pagination,
        filters,
      });
      throw error;
    }
  }

  protected async processChunk(items: StokItem[]): Promise<any[]> {
    const processedItems: any[] = [];
    const errors: string[] = [];

    logger.debug(`Processing STOKLAR chunk with ${items.length} items`);

    for (const item of items) {
      try {
        if (!this.validateItem(item)) {
          errors.push(`Invalid STOKLAR item: ${JSON.stringify(item)}`);
          continue;
        }

        // Transform item for database
        const transformedItem = this.transformItem(item);
        
        // Insert or update in database
        const result = await this.databaseService.upsertRecord('raw_stoklar', transformedItem);
        processedItems.push(result);

        logger.debug(`Processed STOKLAR item: ${item.sto_kod}`, {
          stoKod: item.sto_kod,
          stoIsim: item.sto_isim,
          marka: item.sto_marka,
        });

      } catch (error) {
        const errorMsg = `Failed to process STOKLAR item ${item.sto_kod}: ${error.message}`;
        errors.push(errorMsg);
        logger.error(errorMsg, {
          stoKod: item.sto_kod,
          error: error.message,
        });
      }
    }

    if (errors.length > 0) {
      logger.warn(`STOKLAR chunk processing completed with ${errors.length} errors`, {
        totalItems: items.length,
        successfulItems: processedItems.length,
        errors: errors.slice(0, 5), // Log first 5 errors
      });
    }

    return processedItems;
  }

  protected validateItem(item: StokItem): boolean {
    // Validate required fields
    if (!item.sto_kod || !item.sto_isim) {
      logger.warn('STOKLAR item validation failed: missing required fields', {
        stoKod: item.sto_kod,
        stoIsim: item.sto_isim,
      });
      return false;
    }

    // Validate data types
    if (typeof item.sto_kod !== 'string' || typeof item.sto_isim !== 'string') {
      logger.warn('STOKLAR item validation failed: invalid data types', {
        stoKod: typeof item.sto_kod,
        stoIsim: typeof item.sto_isim,
      });
      return false;
    }

    return true;
  }

  protected getRetryPolicy(): any {
    return {
      maxAttempts: 3,
      initialDelay: 1000, // 1 second
      maxDelay: 15000,    // 15 seconds
      backoffMultiplier: 2,
      retryableErrors: [
        'NETWORK_ERROR',
        'API_TIMEOUT',
        'DATABASE_TIMEOUT',
        'CONNECTION_ERROR',
        'TEMPORARY_ERROR'
      ],
    };
  }

  private transformItem(item: StokItem): any {
    return {
      sto_kod: item.sto_kod?.trim(),
      sto_isim: item.sto_isim?.trim(),
      sto_uretici_kodu: item.sto_uretici_kodu?.trim(),
      bar_kodu: item.bar_kodu?.trim(),
      sto_marka: item.sto_marka?.trim(),
      sto_doviz_cinsi: item.sto_doviz_cinsi?.trim(),
      sto_urun_sorkod: item.sto_urun_sorkod?.trim(),
      sto_kat1_adi: item.sto_kat1_adi?.trim(),
      sto_kat2_adi: item.sto_kat2_adi?.trim(),
      sto_kat3_adi: item.sto_kat3_adi?.trim(),
      created_at: new Date(),
    };
  }

  /**
   * Get summary statistics for the last sync
   */
  async getSyncSummary(): Promise<{
    totalProducts: number;
    uniqueBrands: number;
    categories: number;
    productsWithBarcodes: number;
    currencyDistribution: any;
  }> {
    try {
      const stats = await this.databaseService.query(`
        SELECT 
          COUNT(*) as total_products,
          COUNT(DISTINCT sto_marka) as unique_brands,
          COUNT(DISTINCT sto_kat1_adi) as categories,
          COUNT(*) FILTER (WHERE bar_kodu IS NOT NULL AND bar_kodu != '') as products_with_barcodes,
          COUNT(DISTINCT sto_doviz_cinsi) as currency_types
        FROM raw_stoklar
        WHERE created_at >= NOW() - INTERVAL '1 hour'
      `);

      const currencyDistribution = await this.databaseService.query(`
        SELECT 
          sto_doviz_cinsi as currency,
          COUNT(*) as product_count
        FROM raw_stoklar
        WHERE created_at >= NOW() - INTERVAL '1 hour'
        AND sto_doviz_cinsi IS NOT NULL
        GROUP BY sto_doviz_cinsi
        ORDER BY product_count DESC
      `);

      return {
        totalProducts: parseInt(stats[0]?.total_products || '0'),
        uniqueBrands: parseInt(stats[0]?.unique_brands || '0'),
        categories: parseInt(stats[0]?.categories || '0'),
        productsWithBarcodes: parseInt(stats[0]?.products_with_barcodes || '0'),
        currencyDistribution: currencyDistribution,
      };
    } catch (error) {
      logger.error('Failed to get STOKLAR sync summary', { error: error.message });
      throw error;
    }
  }

  /**
   * Validate database constraints before sync
   */
  async validateDatabaseState(): Promise<boolean> {
    try {
      // Check if raw_stoklar table exists
      const tableExists = await this.databaseService.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'raw_stoklar'
        );
      `);

      if (!tableExists[0]?.exists) {
        logger.error('RAW_STOKLAR table does not exist in database');
        return false;
      }

      // Check for required indexes
      const indexExists = await this.databaseService.query(`
        SELECT EXISTS (
          SELECT FROM pg_indexes 
          WHERE tablename = 'raw_stoklar' 
          AND indexname = 'idx_stoklar_kod'
        );
      `);

      if (!indexExists[0]?.exists) {
        logger.warn('Missing index on sto_kod for RAW_STOKLAR table - performance may be affected');
      }

      return true;
    } catch (error) {
      logger.error('Failed to validate RAW_STOKLAR database state', { error: error.message });
      return false;
    }
  }
}