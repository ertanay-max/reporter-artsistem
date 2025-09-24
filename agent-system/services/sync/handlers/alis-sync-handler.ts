import { BaseSyncHandler } from './base-sync-handler';
import { ERPApiClient } from '../clients/erp-client';
import { DatabaseService } from '../database/database-service';
import { ERPApiResponse, PaginationParams, ERPAlis } from '../types';
import { logger } from '../utils/logger';

export class AlisSyncHandler extends BaseSyncHandler<ERPAlis> {
  private databaseService: DatabaseService;

  constructor(
    erpClient: ERPApiClient,
    databaseService: DatabaseService,
    chunkSize: number = 150
  ) {
    super('alislar', erpClient, chunkSize);
    this.databaseService = databaseService;
  }

  protected async fetchData(
    pagination: PaginationParams,
    filters?: any
  ): Promise<ERPApiResponse<ERPAlis>> {
    try {
      logger.debug(`Fetching ALISLAR data page ${pagination.page}`, {
        pagination,
        filters,
      });

      const response = await this.erpClient.fetchData<ERPAlis>(
        'alislar',
        pagination,
        filters
      );

      logger.debug(`Fetched ${response.data?.length || 0} ALISLAR records`, {
        page: pagination.page,
        totalRecords: response.totalRecords,
      });

      return response;
    } catch (error) {
      logger.error('Failed to fetch ALISLAR data from ERP', {
        error: error.message,
        pagination,
        filters,
      });
      throw error;
    }
  }

  protected async processChunk(items: ERPAlis[]): Promise<any[]> {
    const processedItems: any[] = [];
    const errors: string[] = [];

    logger.debug(`Processing ALISLAR chunk with ${items.length} items`);

    for (const item of items) {
      try {
        if (!this.validateItem(item)) {
          errors.push(`Invalid ALISLAR item: ${JSON.stringify(item)}`);
          continue;
        }

        // Transform item for database
        const transformedItem = this.transformItem(item);
        
        // Insert or update in database
        const result = await this.databaseService.upsertRecord('raw_alislar', transformedItem);
        processedItems.push(result);

        logger.debug(`Processed ALISLAR item: ${item.sira}`, {
          sira: item.sira,
          cariKod: item.cari_kod,
          stokKodu: item.stok_kod,
          tutar: item.usd_toplam,
        });

      } catch (error) {
        const errorMsg = `Failed to process ALISLAR item ${item.sira}: ${error.message}`;
        errors.push(errorMsg);
        logger.error(errorMsg, {
          sira: item.sira,
          cariKod: item.cari_kod,
          error: error.message,
        });
      }
    }

    if (errors.length > 0) {
      logger.warn(`ALISLAR chunk processing completed with ${errors.length} errors`, {
        totalItems: items.length,
        successfulItems: processedItems.length,
        errors: errors.slice(0, 5), // Log first 5 errors
      });
    }

    return processedItems;
  }

  protected validateItem(item: ERPAlis): boolean {
    // Validate required fields
    if (!item.cari_kod || !item.stok_kod || !item.sira) {
      logger.warn('ALISLAR item validation failed: missing required fields', {
        cariKod: item.cari_kod,
        stokKod: item.stok_kod,
        sira: item.sira,
      });
      return false;
    }

    // Validate data types
    if (typeof item.cari_kod !== 'string' || typeof item.stok_kod !== 'string') {
      logger.warn('ALISLAR item validation failed: invalid data types', {
        cariKod: typeof item.cari_kod,
        stokKod: typeof item.stok_kod,
      });
      return false;
    }

    // Validate amounts
    if (item.miktar <= 0 || (item.usd_toplam && item.usd_toplam < 0)) {
      logger.warn('ALISLAR item validation failed: invalid amounts', {
        miktar: item.miktar,
        usdToplam: item.usd_toplam,
      });
      return false;
    }

    return true;
  }

  protected getRetryPolicy(): any {
    return {
      maxAttempts: 3,
      initialDelay: 1500, // 1.5 seconds
      maxDelay: 20000,    // 20 seconds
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

  private transformItem(item: ERPAlis): any {
    return {
      db: item.db?.trim(),
      donem: item.donem?.trim(),
      yil: item.yil,
      ay: item.ay,
      tarih: item.tarih ? new Date(item.tarih) : null,
      seri: item.seri?.trim(),
      sira: item.sira?.trim(),
      ft_seri: item.ft_seri?.trim(),
      ft_sira: item.ft_sira?.trim(),
      ef_no: item.ef_no?.trim(),
      cari_kod: item.cari_kod?.trim(),
      cari_adi: item.cari_adi?.trim(),
      stok_kod: item.stok_kod?.trim(),
      stok_adi: item.stok_adi?.trim(),
      temel_kategori: item.temel_kategori?.trim(),
      kat1: item.kat1?.trim(),
      kat2: item.kat2?.trim(),
      kat3: item.kat3?.trim(),
      kat4: item.kat4?.trim(),
      kat5: item.kat5?.trim(),
      marka: item.marka?.trim(),
      miktar: item.miktar ? parseFloat(item.miktar.toString()) : 0,
      alis: item.alis ? parseFloat(item.alis.toString()) : 0,
      al_tutar: item.al_tutar ? parseFloat(item.al_tutar.toString()) : 0,
      al_doviz: item.al_doviz?.trim(),
      orj: item.orj ? parseFloat(item.orj.toString()) : 0,
      stok_doviz: item.stok_doviz?.trim(),
      orjinal_toplam: item.orjinal_toplam ? parseFloat(item.orjinal_toplam.toString()) : 0,
      vade: item.vade || 0,
      usd_toplam: item.usd_toplam ? parseFloat(item.usd_toplam.toString()) : 0,
      created_at: new Date(),
    };
  }

  /**
   * Get summary statistics for the last sync
   */
  async getSyncSummary(): Promise<{
    totalPurchases: number;
    totalAmount: number;
    uniqueSuppliers: number;
    uniqueProducts: number;
    avgPurchaseAmount: number;
  }> {
    try {
      const stats = await this.databaseService.query(`
        SELECT 
          COUNT(*) as total_purchases,
          SUM(usd_toplam) as total_amount,
          COUNT(DISTINCT cari_kod) as unique_suppliers,
          COUNT(DISTINCT stok_kod) as unique_products,
          AVG(usd_toplam) as avg_purchase_amount
        FROM raw_alislar
        WHERE created_at >= NOW() - INTERVAL '1 hour'
      `);

      return {
        totalPurchases: parseInt(stats[0]?.total_purchases || '0'),
        totalAmount: parseFloat(stats[0]?.total_amount || '0'),
        uniqueSuppliers: parseInt(stats[0]?.unique_suppliers || '0'),
        uniqueProducts: parseInt(stats[0]?.unique_products || '0'),
        avgPurchaseAmount: parseFloat(stats[0]?.avg_purchase_amount || '0'),
      };
    } catch (error) {
      logger.error('Failed to get ALISLAR sync summary', { error: error.message });
      throw error;
    }
  }

  /**
   * Validate Turkish business rules
   */
  async validateTurkishBusinessRules(): Promise<boolean> {
    try {
      // Check for purchases with high USD amounts
      const highValuePurchases = await this.databaseService.query(`
        SELECT COUNT(*) as high_value_count
        FROM raw_alislar 
        WHERE usd_toplam > 10000
        AND created_at >= NOW() - INTERVAL '1 hour'
      `);

      if (parseInt(highValuePurchases[0]?.high_value_count || '0') > 0) {
        logger.info('Found high-value purchases', {
          highValueCount: highValuePurchases[0].high_value_count,
        });
      }

      // Check for negative vade (payment terms)
      const negativeVade = await this.databaseService.query(`
        SELECT COUNT(*) as negative_vade_count
        FROM raw_alislar 
        WHERE vade < 0
        AND created_at >= NOW() - INTERVAL '1 hour'
      `);

      if (parseInt(negativeVade[0]?.negative_vade_count || '0') > 0) {
        logger.info('Found purchases with negative payment terms', {
          negativeVadeCount: negativeVade[0].negative_vade_count,
        });
      }

      return true;
    } catch (error) {
      logger.error('Failed to validate Turkish business rules for ALISLAR', { error: error.message });
      return false;
    }
  }
}