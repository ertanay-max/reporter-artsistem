import { BaseSyncHandler } from './base-sync-handler';
import { ERPApiClient } from '../clients/erp-client';
import { DatabaseService } from '../database/database-service';
import { ERPApiResponse, PaginationParams } from '../types';
import { logger } from '../utils/logger';

export interface SatisItem {
  seri: string;
  fatNo: number;
  tarih: string;
  yil: number;
  ay: number;
  gun: number;
  vade: number;
  carI_KODU: string;
  carI_UNVANI: string;
  satici?: string;
  temsilci?: string;
  marka?: string;
  temelKat?: string;
  kat1?: string;
  kat2?: string;
  kat3?: string;
  kat4?: string;
  kat5?: string;
  stoK_KODU: string;
  stoK_ADI: string;
  miktar: string;
  doviz: string;
  alis: number;
  satis: number;
  usD_ALIS: number;
  usD_SATIS: number;
  satiS_TUTAR: number;
  b_KAR: number;
  toplaM_KAR: number;
  kaynak?: string;
  vkn?: string;
  sevK_ILCE?: string;
  sevK_IL?: string;
  sevK_ULKE?: string;
  carI_ILCE?: string;
  carI_IL?: string;
  carI_ULKE?: string;
  depO_NO?: number;
  stH_ADR_NO?: number;
  tesliM_TURU?: string;
}

export class SatisSyncHandler extends BaseSyncHandler<SatisItem> {
  private databaseService: DatabaseService;

  constructor(
    erpClient: ERPApiClient,
    databaseService: DatabaseService,
    chunkSize: number = 100
  ) {
    super('satislar', erpClient, chunkSize);
    this.databaseService = databaseService;
  }

  protected async fetchData(
    pagination: PaginationParams,
    filters?: any
  ): Promise<ERPApiResponse<SatisItem>> {
    try {
      logger.debug(`Fetching SATISLAR data page ${pagination.page}`, {
        pagination,
        filters,
      });

      const response = await this.erpClient.fetchData<SatisItem>(
        'satislar',
        pagination,
        filters
      );

      logger.debug(`Fetched ${response.data?.length || 0} SATISLAR records`, {
        page: pagination.page,
        totalRecords: response.totalRecords,
      });

      return response;
    } catch (error) {
      logger.error('Failed to fetch SATISLAR data from ERP', {
        error: error.message,
        pagination,
        filters,
      });
      throw error;
    }
  }

  protected async processChunk(items: SatisItem[]): Promise<any[]> {
    const processedItems: any[] = [];
    const errors: string[] = [];

    logger.debug(`Processing SATISLAR chunk with ${items.length} items`);

    for (const item of items) {
      try {
        if (!this.validateItem(item)) {
          errors.push(`Invalid SATISLAR item: ${JSON.stringify(item)}`);
          continue;
        }

        // Transform item for database
        const transformedItem = this.transformItem(item);
        
        // Insert or update in database
        const result = await this.databaseService.upsertRecord('raw_satislar', transformedItem);
        processedItems.push(result);

        logger.debug(`Processed SATISLAR item: ${item.fatNo}`, {
          fatNo: item.fatNo,
          cariKodu: item.carI_KODU,
          stokKodu: item.stoK_KODU,
          tutar: item.satiS_TUTAR,
        });

      } catch (error) {
        const errorMsg = `Failed to process SATISLAR item ${item.fatNo}: ${error.message}`;
        errors.push(errorMsg);
        logger.error(errorMsg, {
          fatNo: item.fatNo,
          cariKodu: item.carI_KODU,
          error: error.message,
        });
      }
    }

    if (errors.length > 0) {
      logger.warn(`SATISLAR chunk processing completed with ${errors.length} errors`, {
        totalItems: items.length,
        successfulItems: processedItems.length,
        errors: errors.slice(0, 5), // Log first 5 errors
      });
    }

    return processedItems;
  }

  protected validateItem(item: SatisItem): boolean {
    // Validate required fields
    if (!item.fatNo || !item.carI_KODU || !item.stoK_KODU) {
      logger.warn('SATISLAR item validation failed: missing required fields', {
        fatNo: item.fatNo,
        cariKodu: item.carI_KODU,
        stokKodu: item.stoK_KODU,
      });
      return false;
    }

    // Validate data types
    if (typeof item.carI_KODU !== 'string' || typeof item.stoK_KODU !== 'string') {
      logger.warn('SATISLAR item validation failed: invalid data types', {
        cariKodu: typeof item.carI_KODU,
        stokKodu: typeof item.stoK_KODU,
      });
      return false;
    }

    // Validate amounts
    if (!item.miktar || parseFloat(item.miktar) <= 0) {
      logger.warn('SATISLAR item validation failed: invalid quantity', {
        fatNo: item.fatNo,
        miktar: item.miktar,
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

  private transformItem(item: SatisItem): any {
    return {
      seri: item.seri?.trim(),
      fat_no: item.fatNo,
      tarih: item.tarih ? new Date(item.tarih) : null,
      yil: item.yil,
      ay: item.ay,
      gun: item.gun,
      vade: item.vade || 0,
      cari_kodu: item.carI_KODU?.trim(),
      cari_unvani: item.carI_UNVANI?.trim(),
      satici: item.satici?.trim(),
      temsilci: item.temsilci?.trim(),
      marka: item.marka?.trim(),
      temel_kat: item.temelKat?.trim(),
      kat1: item.kat1?.trim(),
      kat2: item.kat2?.trim(),
      kat3: item.kat3?.trim(),
      kat4: item.kat4?.trim(),
      kat5: item.kat5?.trim(),
      stok_kodu: item.stoK_KODU?.trim(),
      stok_adi: item.stoK_ADI?.trim(),
      miktar: item.miktar ? parseFloat(item.miktar) : 0,
      doviz: item.doviz?.trim(),
      alis: item.alis ? parseFloat(item.alis.toString()) : 0,
      satis: item.satis ? parseFloat(item.satis.toString()) : 0,
      usd_alis: item.usD_ALIS ? parseFloat(item.usD_ALIS.toString()) : 0,
      usd_satis: item.usD_SATIS ? parseFloat(item.usD_SATIS.toString()) : 0,
      satis_tutar: item.satiS_TUTAR ? parseFloat(item.satiS_TUTAR.toString()) : 0,
      b_kar: item.b_KAR ? parseFloat(item.b_KAR.toString()) : 0,
      toplam_kar: item.toplaM_KAR ? parseFloat(item.toplaM_KAR.toString()) : 0,
      kaynak: item.kaynak?.trim(),
      vkn: item.vkn?.trim(),
      sevk_ilce: item.sevK_ILCE?.trim(),
      sevk_il: item.sevK_IL?.trim(),
      sevk_ulke: item.sevK_ULKE?.trim(),
      cari_ilce: item.carI_ILCE?.trim(),
      cari_il: item.carI_IL?.trim(),
      cari_ulke: item.carI_ULKE?.trim(),
      depo_no: item.depO_NO || null,
      sth_adr_no: item.stH_ADR_NO || null,
      teslim_turu: item.tesliM_TURU?.trim(),
      created_at: new Date(),
    };
  }

  /**
   * Get summary statistics for the last sync
   */
  async getSyncSummary(): Promise<{
    totalSales: number;
    totalRevenue: number;
    totalProfit: number;
    uniqueCustomers: number;
    uniqueProducts: number;
    avgSaleAmount: number;
  }> {
    try {
      const stats = await this.databaseService.query(`
        SELECT 
          COUNT(*) as total_sales,
          SUM(satis_tutar) as total_revenue,
          SUM(toplam_kar) as total_profit,
          COUNT(DISTINCT cari_kodu) as unique_customers,
          COUNT(DISTINCT stok_kodu) as unique_products,
          AVG(satis_tutar) as avg_sale_amount
        FROM raw_satislar
        WHERE created_at >= NOW() - INTERVAL '1 hour'
      `);

      return {
        totalSales: parseInt(stats[0]?.total_sales || '0'),
        totalRevenue: parseFloat(stats[0]?.total_revenue || '0'),
        totalProfit: parseFloat(stats[0]?.total_profit || '0'),
        uniqueCustomers: parseInt(stats[0]?.unique_customers || '0'),
        uniqueProducts: parseInt(stats[0]?.unique_products || '0'),
        avgSaleAmount: parseFloat(stats[0]?.avg_sale_amount || '0'),
      };
    } catch (error) {
      logger.error('Failed to get SATISLAR sync summary', { error: error.message });
      throw error;
    }
  }

  /**
   * Validate Turkish business rules
   */
  async validateTurkishBusinessRules(): Promise<boolean> {
    try {
      // Check for sales with high USD amounts
      const highValueSales = await this.databaseService.query(`
        SELECT COUNT(*) as high_value_count
        FROM raw_satislar 
        WHERE usd_satis > 10000
        AND created_at >= NOW() - INTERVAL '1 hour'
      `);

      if (parseInt(highValueSales[0]?.high_value_count || '0') > 0) {
        logger.info('Found high-value sales', {
          highValueCount: highValueSales[0].high_value_count,
        });
      }

      // Check for negative profit margins
      const negativeProfitSales = await this.databaseService.query(`
        SELECT COUNT(*) as negative_profit_count
        FROM raw_satislar 
        WHERE b_kar < 0
        AND created_at >= NOW() - INTERVAL '1 hour'
      `);

      if (parseInt(negativeProfitSales[0]?.negative_profit_count || '0') > 0) {
        logger.warn('Found sales with negative profit margins', {
          negativeProfitCount: negativeProfitSales[0].negative_profit_count,
        });
      }

      // Check Turkish city distribution
      const cityDistribution = await this.databaseService.query(`
        SELECT cari_il, COUNT(*) as sale_count
        FROM raw_satislar 
        WHERE cari_il IN ('İSTANBUL', 'ANKARA', 'İZMİR', 'BURSA', 'ANTALYA')
        AND created_at >= NOW() - INTERVAL '1 hour'
        GROUP BY cari_il
        ORDER BY sale_count DESC
      `);

      if (cityDistribution.length > 0) {
        logger.info('Sales distribution in major Turkish cities', {
          cityDistribution: cityDistribution,
        });
      }

      return true;
    } catch (error) {
      logger.error('Failed to validate Turkish business rules for SATISLAR', { error: error.message });
      return false;
    }
  }
}