import { BaseSyncHandler } from './base-sync-handler';
import { ERPApiClient } from '../clients/erp-client';
import { DatabaseService } from '../database/database-service';
import { ERPApiResponse, PaginationParams } from '../types';
import { logger } from '../utils/logger';

export interface CariItem {
  cari_kod: string;
  cari_unvan: string;
  cari_vdaire_no?: string;
  cari_temsilci_kodu?: string;
  adr_il?: string;
  cari_doviz_cinsi?: string;
}

export class CarilerSyncHandler extends BaseSyncHandler<CariItem> {
  private databaseService: DatabaseService;

  constructor(
    erpClient: ERPApiClient,
    databaseService: DatabaseService,
    chunkSize: number = 200
  ) {
    super('cariler', erpClient, chunkSize);
    this.databaseService = databaseService;
  }

  protected async fetchData(
    pagination: PaginationParams,
    filters?: any
  ): Promise<ERPApiResponse<CariItem>> {
    try {
      logger.debug(`Fetching CARILER data page ${pagination.page}`, {
        pagination,
        filters,
      });

      const response = await this.erpClient.fetchData<CariItem>(
        'cariler',
        pagination,
        filters
      );

      logger.debug(`Fetched ${response.data?.length || 0} CARILER records`, {
        page: pagination.page,
        totalRecords: response.totalRecords,
      });

      return response;
    } catch (error) {
      logger.error('Failed to fetch CARILER data from ERP', {
        error: error.message,
        pagination,
        filters,
      });
      throw error;
    }
  }

  protected async processChunk(items: CariItem[]): Promise<any[]> {
    const processedItems: any[] = [];
    const errors: string[] = [];

    logger.debug(`Processing CARILER chunk with ${items.length} items`);

    for (const item of items) {
      try {
        if (!this.validateItem(item)) {
          errors.push(`Invalid CARILER item: ${JSON.stringify(item)}`);
          continue;
        }

        // Transform item for database
        const transformedItem = this.transformItem(item);
        
        // Insert or update in database
        const result = await this.databaseService.upsertRecord('raw_cariler', transformedItem);
        processedItems.push(result);

        logger.debug(`Processed CARILER item: ${item.cari_kod}`, {
          cariKod: item.cari_kod,
          cariUnvan: item.cari_unvan,
          il: item.adr_il,
        });

      } catch (error) {
        const errorMsg = `Failed to process CARILER item ${item.cari_kod}: ${error.message}`;
        errors.push(errorMsg);
        logger.error(errorMsg, {
          cariKod: item.cari_kod,
          error: error.message,
        });
      }
    }

    if (errors.length > 0) {
      logger.warn(`CARILER chunk processing completed with ${errors.length} errors`, {
        totalItems: items.length,
        successfulItems: processedItems.length,
        errors: errors.slice(0, 5), // Log first 5 errors
      });
    }

    return processedItems;
  }

  protected validateItem(item: CariItem): boolean {
    // Validate required fields
    if (!item.cari_kod || !item.cari_unvan) {
      logger.warn('CARILER item validation failed: missing required fields', {
        cariKod: item.cari_kod,
        cariUnvan: item.cari_unvan,
      });
      return false;
    }

    // Validate data types
    if (typeof item.cari_kod !== 'string' || typeof item.cari_unvan !== 'string') {
      logger.warn('CARILER item validation failed: invalid data types', {
        cariKod: typeof item.cari_kod,
        cariUnvan: typeof item.cari_unvan,
      });
      return false;
    }

    // Validate Turkish tax number format if present
    if (item.cari_vdaire_no && !/^\d{10,11}$/.test(item.cari_vdaire_no)) {
      logger.warn('CARILER item validation failed: invalid tax number format', {
        cariKod: item.cari_kod,
        vdaireNo: item.cari_vdaire_no,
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

  private transformItem(item: CariItem): any {
    return {
      cari_kod: item.cari_kod?.trim(),
      cari_unvan: item.cari_unvan?.trim(),
      cari_vdaire_no: item.cari_vdaire_no?.trim(),
      cari_temsilci_kodu: item.cari_temsilci_kodu?.trim(),
      adr_il: item.adr_il?.trim(),
      cari_doviz_cinsi: item.cari_doviz_cinsi?.trim() || 'TL', // Default to Turkish Lira
      created_at: new Date(),
    };
  }

  /**
   * Get summary statistics for the last sync
   */
  async getSyncSummary(): Promise<{
    totalCustomers: number;
    uniqueCities: number;
    currencyDistribution: any;
    representativeDistribution: any;
    customersWithTaxNumbers: number;
  }> {
    try {
      const stats = await this.databaseService.query(`
        SELECT 
          COUNT(*) as total_customers,
          COUNT(DISTINCT adr_il) as unique_cities,
          COUNT(*) FILTER (WHERE cari_vdaire_no IS NOT NULL AND cari_vdaire_no != '') as customers_with_tax_numbers
        FROM raw_cariler
        WHERE created_at >= NOW() - INTERVAL '1 hour'
      `);

      const currencyDistribution = await this.databaseService.query(`
        SELECT 
          cari_doviz_cinsi as currency,
          COUNT(*) as customer_count
        FROM raw_cariler
        WHERE created_at >= NOW() - INTERVAL '1 hour'
        AND cari_doviz_cinsi IS NOT NULL
        GROUP BY cari_doviz_cinsi
        ORDER BY customer_count DESC
      `);

      const representativeDistribution = await this.databaseService.query(`
        SELECT 
          cari_temsilci_kodu as representative,
          COUNT(*) as customer_count
        FROM raw_cariler
        WHERE created_at >= NOW() - INTERVAL '1 hour'
        AND cari_temsilci_kodu IS NOT NULL AND cari_temsilci_kodu != ''
        GROUP BY cari_temsilci_kodu
        ORDER BY customer_count DESC
        LIMIT 10
      `);

      return {
        totalCustomers: parseInt(stats[0]?.total_customers || '0'),
        uniqueCities: parseInt(stats[0]?.unique_cities || '0'),
        customersWithTaxNumbers: parseInt(stats[0]?.customers_with_tax_numbers || '0'),
        currencyDistribution: currencyDistribution,
        representativeDistribution: representativeDistribution,
      };
    } catch (error) {
      logger.error('Failed to get CARILER sync summary', { error: error.message });
      throw error;
    }
  }

  /**
   * Validate Turkish business rules
   */
  async validateTurkishBusinessRules(): Promise<boolean> {
    try {
      // Check for duplicate tax numbers
      const duplicates = await this.databaseService.query(`
        SELECT cari_vdaire_no, COUNT(*) as count
        FROM raw_cariler 
        WHERE cari_vdaire_no IS NOT NULL AND cari_vdaire_no != ''
        GROUP BY cari_vdaire_no 
        HAVING COUNT(*) > 1
      `);

      if (duplicates.length > 0) {
        logger.warn('Found duplicate tax numbers in CARILER data', {
          duplicateCount: duplicates.length,
          examples: duplicates.slice(0, 3),
        });
      }

      // Check for customers in major Turkish cities
      const majorCities = await this.databaseService.query(`
        SELECT adr_il, COUNT(*) as customer_count
        FROM raw_cariler 
        WHERE adr_il IN ('İSTANBUL', 'ANKARA', 'İZMİR', 'BURSA', 'ANTALYA')
        AND created_at >= NOW() - INTERVAL '1 hour'
        GROUP BY adr_il
        ORDER BY customer_count DESC
      `);

      if (majorCities.length > 0) {
        logger.info('Customer distribution in major Turkish cities', {
          majorCities: majorCities,
        });
      }

      return true;
    } catch (error) {
      logger.error('Failed to validate Turkish business rules for CARILER', { error: error.message });
      return false;
    }
  }
}