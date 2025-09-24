import { BaseSyncHandler } from './base-sync-handler';
import { ERPApiClient } from '../clients/erp-client';
import { DatabaseService } from '../database/database-service';
import { ERPApiResponse, PaginationParams, ERPEnvanter } from '../types';
import { logger } from '../utils/logger';

export interface EnvanterItem {
  STOK_KODU: string;
  STOK_ADI: string;
  KAT1?: string;
  KAT2?: string;
  KAT3?: string;
  KAT4?: string;
  KAT5?: string;
  MARKA?: string;
  URUN_SORUMLUSU?: string;
  ELDEKI_MIKTAR?: number;
  USD_MALIYET?: number;
  SON_ALISTAN_GECEN_GUN?: number;
  ENVANTER?: number;
  ENVANTER_360?: number;
  ENVANTER_240?: number;
  ENVANTER_120?: number;
  ENVANTER_90?: number;
  ENVANTER_60?: number;
  ENVANTER_45?: number;
  ENVANTER_30?: number;
  SON_ALIS_TARIHI?: string;
  SON_ALIS_FIYAT?: number;
  SON_ALIS_CARI_KODU?: string;
  SON_ALIS_CARI?: string;
  SON_ALIS_MIKTAR?: number;
  SON_ALIS_VADE?: number;
  CIRO_3_AY_ONCE?: number;
  KAR_3_AY_ONCE?: number;
  CIRO_2_AY_ONCE?: number;
  KAR_2_AY_ONCE?: number;
  CIRO_1_AY_ONCE?: number;
  KAR_1_AY_ONCE?: number;
  CIRO_MEVCUT_AY?: number;
  KAR_MEVCUT_AY?: number;
  ITH_ICS?: string;
  SIPARIS?: number;
  SAT_ADET_3_AY_ONCE?: number;
  SAT_ADET_2_AY_ONCE?: number;
  SAT_ADET_1_AY_ONCE?: number;
  SAT_ADET_MEVCUT_AY?: number;
  SIPARIS_ISTANBUL?: number;
  SIPARIS_ANKARA?: number;
  SIPARIS_GAZIANTEP?: number;
  SIPARIS_TOPLAM?: number;
  STOK_ISTANBUL?: number;
  STOK_ANKARA?: number;
  STOK_GAZIANTEP?: number;
  STOK_TOPLAM?: number;
}

export class EnvanterSyncHandler extends BaseSyncHandler<ERPEnvanter> {
  private databaseService: DatabaseService;

  constructor(
    erpClient: ERPApiClient,
    databaseService: DatabaseService,
    chunkSize: number = 50
  ) {
    super('envanter', erpClient, chunkSize);
    this.databaseService = databaseService;
  }

  protected async fetchData(
    pagination: PaginationParams,
    filters?: any
  ): Promise<ERPApiResponse<ERPEnvanter>> {
    try {
      logger.debug(`Fetching ENVANTER data page ${pagination.page}`, {
        pagination,
        filters,
      });

      const response = await this.erpClient.fetchData<ERPEnvanter>(
        'envanter',
        pagination,
        filters
      );

      logger.debug(`Fetched ${response.data?.length || 0} ENVANTER records`, {
        page: pagination.page,
        totalRecords: response.totalRecords,
      });

      return response;
    } catch (error) {
      logger.error('Failed to fetch ENVANTER data from ERP', {
        error: error.message,
        pagination,
        filters,
      });
      throw error;
    }
  }

  protected async processChunk(items: ERPEnvanter[]): Promise<any[]> {
    const processedItems: any[] = [];
    const errors: string[] = [];

    logger.debug(`Processing ENVANTER chunk with ${items.length} items`);

    for (const item of items) {
      try {
        if (!this.validateItem(item)) {
          errors.push(`Invalid ENVANTER item: ${JSON.stringify(item)}`);
          continue;
        }

        // Transform item for database
        const transformedItem = this.transformItem(item);
        
        // Insert or update in database
        const result = await this.databaseService.upsertRecord('raw_envanter', transformedItem);
        processedItems.push(result);

        logger.debug(`Processed ENVANTER item: ${item.stok_kodu}`, {
          stokKodu: item.stok_kodu,
          stokAdi: item.stok_adi,
          eldekiMiktar: item.eldeki_miktar,
        });

      } catch (error) {
        const errorMsg = `Failed to process ENVANTER item ${item.stok_kodu}: ${error.message}`;
        errors.push(errorMsg);
        logger.error(errorMsg, {
          stokKodu: item.stok_kodu,
          error: error.message,
        });
      }
    }

    if (errors.length > 0) {
      logger.warn(`ENVANTER chunk processing completed with ${errors.length} errors`, {
        totalItems: items.length,
        successfulItems: processedItems.length,
        errors: errors.slice(0, 5), // Log first 5 errors
      });
    }

    return processedItems;
  }

  protected validateItem(item: ERPEnvanter): boolean {
    // Validate required fields
    if (!item.stok_kodu) {
      logger.warn('ENVANTER item validation failed: missing required fields', {
        stokKodu: item.stok_kodu,
        stokAdi: item.stok_adi,
      });
      return false;
    }

    // Validate data types
    if (typeof item.stok_kodu !== 'string') {
      logger.warn('ENVANTER item validation failed: invalid data types', {
        stokKodu: typeof item.stok_kodu,
        stokAdi: typeof item.stok_adi,
      });
      return false;
    }

    return true;
  }

  protected getRetryPolicy(): any {
    return {
      maxAttempts: 3,
      initialDelay: 2000, // 2 seconds
      maxDelay: 30000,    // 30 seconds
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

  private transformItem(item: ERPEnvanter): any {
    return {
      stok_kodu: item.stok_kodu?.trim(),
      stok_adi: item.stok_adi?.trim(),
      kat1: item.kat1?.trim(),
      kat2: item.kat2?.trim(),
      kat3: item.kat3?.trim(),
      kat4: item.kat4?.trim(),
      kat5: item.kat5?.trim(),
      marka: item.marka?.trim(),
      urun_sorumlusu: item.urun_sorumlusu?.trim(),
      eldeki_miktar: item.eldeki_miktar ? parseFloat(item.eldeki_miktar.toString()) : null,
      usd_maliyet: item.usd_maliyet ? parseFloat(item.usd_maliyet.toString()) : null,
      son_alistan_gecen_gun: item.son_alistan_gecen_gun || null,
      envanter: item.envanter ? parseFloat(item.envanter.toString()) : null,
      envanter_360: item.envanter_360 ? parseFloat(item.envanter_360.toString()) : null,
      envanter_240: item.envanter_240 ? parseFloat(item.envanter_240.toString()) : null,
      envanter_120: item.envanter_120 ? parseFloat(item.envanter_120.toString()) : null,
      envanter_90: item.envanter_90 ? parseFloat(item.envanter_90.toString()) : null,
      envanter_60: item.envanter_60 ? parseFloat(item.envanter_60.toString()) : null,
      envanter_45: item.envanter_45 ? parseFloat(item.envanter_45.toString()) : null,
      envanter_30: item.envanter_30 ? parseFloat(item.envanter_30.toString()) : null,
      son_alis_tarihi: item.son_alis_tarihi ? new Date(item.son_alis_tarihi) : null,
      son_alis_fiyat: item.son_alis_fiyat ? parseFloat(item.son_alis_fiyat.toString()) : null,
      son_alis_cari_kodu: item.son_alis_cari_kodu?.trim(),
      son_alis_cari: item.son_alis_cari?.trim(),
      son_alis_miktar: item.son_alis_miktar ? parseFloat(item.son_alis_miktar.toString()) : null,
      son_alis_vade: item.son_alis_vade || null,
      ciro_3_ay_once: item.ciro_3_ay_once ? parseFloat(item.ciro_3_ay_once.toString()) : null,
      kar_3_ay_once: item.kar_3_ay_once ? parseFloat(item.kar_3_ay_once.toString()) : null,
      ciro_2_ay_once: item.ciro_2_ay_once ? parseFloat(item.ciro_2_ay_once.toString()) : null,
      kar_2_ay_once: item.kar_2_ay_once ? parseFloat(item.kar_2_ay_once.toString()) : null,
      ciro_1_ay_once: item.ciro_1_ay_once ? parseFloat(item.ciro_1_ay_once.toString()) : null,
      kar_1_ay_once: item.kar_1_ay_once ? parseFloat(item.kar_1_ay_once.toString()) : null,
      ciro_mevcut_ay: item.ciro_mevcut_ay ? parseFloat(item.ciro_mevcut_ay.toString()) : null,
      kar_mevcut_ay: item.kar_mevcut_ay ? parseFloat(item.kar_mevcut_ay.toString()) : null,
      ith_ics: item.ith_ics?.trim(),
      siparis: item.siparis || null,
      sat_adet_3_ay_once: item.sat_adet_3_ay_once || null,
      sat_adet_2_ay_once: item.sat_adet_2_ay_once || null,
      sat_adet_1_ay_once: item.sat_adet_1_ay_once || null,
      sat_adet_mevcut_ay: item.sat_adet_mevcut_ay || null,
      siparis_istanbul: item.siparis_istanbul || null,
      siparis_ankara: item.siparis_ankara || null,
      siparis_gaziantep: item.siparis_gaziantep || null,
      siparis_toplam: item.siparis_toplam || null,
      stok_istanbul: item.stok_istanbul || null,
      stok_ankara: item.stok_ankara || null,
      stok_gaziantep: item.stok_gaziantep || null,
      stok_toplam: item.stok_toplam || null,
      last_sync: new Date().toISOString(),
      created_at: new Date(),
    };
  }

  /**
   * Get summary statistics for the last sync
   */
  async getSyncSummary(): Promise<{
    totalItems: number;
    uniqueStocks: number;
    totalQuantity: number;
    averageQuantity: number;
    depoCount: number;
  }> {
    try {
      const stats = await this.databaseService.query(`
        SELECT 
          COUNT(*) as total_items,
          COUNT(DISTINCT stok_kodu) as unique_stocks,
          SUM(eldeki_miktar) as total_quantity,
          AVG(eldeki_miktar) as average_quantity,
          0 as depo_count
        FROM raw_envanter
        WHERE created_at >= NOW() - INTERVAL '1 hour'
      `);

      return {
        totalItems: parseInt(stats[0]?.total_items || '0'),
        uniqueStocks: parseInt(stats[0]?.unique_stocks || '0'),
        totalQuantity: parseFloat(stats[0]?.total_quantity || '0'),
        averageQuantity: parseFloat(stats[0]?.average_quantity || '0'),
        depoCount: 0,
      };
    } catch (error) {
      logger.error('Failed to get ENVANTER sync summary', { error: error.message });
      throw error;
    }
  }

  /**
   * Validate database constraints before sync
   */
  async validateDatabaseState(): Promise<boolean> {
    try {
      // Check if raw_envanter table exists
      const tableExists = await this.databaseService.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'raw_envanter'
        );
      `);

      if (!tableExists[0]?.exists) {
        logger.error('RAW_ENVANTER table does not exist in database');
        return false;
      }

      // Check for required indexes
      const indexExists = await this.databaseService.query(`
        SELECT EXISTS (
          SELECT FROM pg_indexes 
          WHERE tablename = 'raw_envanter' 
          AND indexname = 'idx_envanter_kod'
        );
      `);

      if (!indexExists[0]?.exists) {
        logger.warn('Missing index on stok_kodu for RAW_ENVANTER table - performance may be affected');
      }

      return true;
    } catch (error) {
      logger.error('Failed to validate RAW_ENVANTER database state', { error: error.message });
      return false;
    }
  }
}