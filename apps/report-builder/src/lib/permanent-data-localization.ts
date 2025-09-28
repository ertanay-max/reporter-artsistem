/**
 * Turkish localization for permanent data sync terminology
 * Supports Turkish business UI patterns and proper terminology
 */

export const PERMANENT_DATA_TERMS = {
  // Core concepts
  permanentData: 'Kalıcı Veri',
  ongoingSync: 'Devam Eden Senkronizasyon',
  historicalData: 'Tarihsel Veri',
  boundaryDate: 'Sınır Tarihi',
  cutoffDate: 'Kesim Tarihi',
  
  // Status terms
  completed: 'Tamamlandı',
  inProgress: 'İşleniyor',
  pending: 'Beklemede',
  failed: 'Başarısız',
  empty: 'Boş',
  active: 'Aktif',
  
  // Time periods
  quarter: 'Çeyrek',
  quarters: 'Çeyrekler',
  year: 'Yıl',
  years: 'Yıllar',
  period: 'Dönem',
  periods: 'Dönemler',
  
  // Data operations
  download: 'İndirme',
  sync: 'Senkronizasyon',
  migration: 'Migrasyon',
  processing: 'İşleme',
  
  // Tables
  satislar: 'Satışlar',
  alislar: 'Alışlar',
  stoklar: 'Stoklar',
  cariler: 'Cariler',
  envanter: 'Envanter',
  
  // Messages
  permanentDataComplete: 'Kalıcı veri indirmesi tamamlandı',
  ongoingSyncActive: 'Devam eden senkronizasyon aktif',
  boundaryInfo: 'Sınır bilgisi',
  excludesPermanent: 'Kalıcı veri dahil değil',
  historicalDownloadComplete: 'Tarihsel veri indirmesi tamamlandı',
  
  // Progress indicators
  progressPercentage: '% İlerleme',
  remainingTime: 'Kalan Süre',
  estimatedCompletion: 'Tahmini Tamamlanma',
  processingSpeed: 'İşlem Hızı',
  
  // Date formats
  dateRange: {
    permanent: '2007-2025 Q1',
    ongoing: '2025 Q2+',
    cutoff: '2025-03-31',
    ongoingStart: '2025-04-01'
  },
  
  // Descriptions
  descriptions: {
    permanentData: 'Tarihsel veri indirmesi ile alınan 2007-2025 Q1 arası tüm veriler',
    ongoingSync: '2025 Q2\'den itibaren düzenli çeyreklik senkronizasyon işlemleri',
    boundaryExplanation: 'Kalıcı veri ve devam eden sync arasındaki ayrım',
    excludePermanentNote: 'Bu metrikler sadece devam eden sync (2025 Q2+) dönemini kapsar'
  }
} as const;

export const formatPermanentDataStatus = (status: {
  isComplete: boolean;
  completedQuarters: number;
  totalQuarters: number;
}): string => {
  if (status.isComplete) {
    return `${PERMANENT_DATA_TERMS.permanentDataComplete} (${status.completedQuarters}/${status.totalQuarters})`;
  }
  return `${PERMANENT_DATA_TERMS.inProgress} (${status.completedQuarters}/${status.totalQuarters})`;
};

export const formatOngoingSyncStatus = (status: {
  isActive: boolean;
  completedQuarters: number;
  totalQuarters: number;
  currentQuarter?: string;
}): string => {
  const progress = `${status.completedQuarters}/${status.totalQuarters}`;
  
  if (status.isActive) {
    return `${PERMANENT_DATA_TERMS.ongoingSyncActive} - ${progress}${status.currentQuarter ? ` (${status.currentQuarter})` : ''}`;
  }
  
  return `${PERMANENT_DATA_TERMS.ongoingSync} - ${progress}`;
};

export const formatQuarterDisplay = (year: number, quarter: number): string => {
  return `${year} Q${quarter}`;
};

export const formatTableName = (tableName: string): string => {
  const tableNames = PERMANENT_DATA_TERMS as any;
  return tableNames[tableName] || tableName;
};

export const formatDateRange = (startDate: string, endDate: string): string => {
  return `${startDate} - ${endDate}`;
};

export const getBoundaryMessage = (): string => {
  return `${PERMANENT_DATA_TERMS.descriptions.permanentData}. ${PERMANENT_DATA_TERMS.descriptions.ongoingSync}.`;
};

export default PERMANENT_DATA_TERMS;