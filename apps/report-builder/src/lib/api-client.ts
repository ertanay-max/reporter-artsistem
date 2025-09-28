import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '';

// Create axios instance with default configuration
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error);
    if (error.response?.status === 500) {
      console.error('Server Error:', error.response.data);
    }
    return Promise.reject(error);
  }
);

// API interfaces
export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface ApiResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Stoklar data types - EXACT match with backend API response
export interface StokItem {
  sto_kod: string;
  sto_isim: string;
  sto_uretici_kodu: string;
  bar_kodu: string;
  sto_marka: string;
  sto_doviz_cinsi: string;
  sto_urun_sorkod: string;
  sto_kat1_adi: string;
  sto_kat2_adi: string;
  sto_kat3_adi: string;
}

// Cariler data types - EXACT match with RAW_CARILER columns (6 columns)
export interface CariItem {
  cari_kod: string;
  cari_unvan: string;
  cari_vdaire_no: string;
  cari_temsilci_kodu: string;
  adr_il: string;
  cari_doviz_cinsi: string;
}

// Satislar data types - EXACT match with RAW_SATISLAR columns (42 columns)
export interface SatisItem {
  seri: string;
  fatNo: string;
  tarih: string;
  yil: number;
  ay: number;
  gun: number;
  vade: string;
  carI_KODU: string;
  carI_UNVANI: string;
  satici: string;
  temsilci: string;
  marka: string;
  temelKat: string;
  kat1: string;
  kat2: string;
  kat3: string;
  kat4: string;
  kat5: string;
  stoK_KODU: string;
  stoK_ADI: string;
  miktar: number;
  doviz: string;
  alis: number;
  satis: number;
  usD_ALIS: number;
  usD_SATIS: number;
  satiS_TUTAR: number;
  b_KAR: number;
  toplaM_KAR: number;
  kaynak: string;
  vkn: string;
  sevK_ILCE: string;
  sevK_IL: string;
  sevK_ULKE: string;
  carI_ILCE: string;
  carI_IL: string;
  carI_ULKE: string;
  depO_NO: string;
  stH_ADR_NO: string;
  tesliM_TURU: string;
}

// Alislar data types - EXACT match with RAW_ALISLAR columns (32 columns)
export interface AlisItem {
  db: string;
  donem: string;
  yil: number;
  ay: number;
  tarih: string;
  seri: string;
  sira: number;
  fT_SERI: string;
  fT_SIRA: number;
  eF_NO: string;
  carI_KOD: string;
  carI_ADI: string;
  stoK_KOD: string;
  stoK_ADI: string;
  temeL_KATEGORI: string;
  kaT1: string;
  kaT2: string;
  kaT3: string;
  kaT4: string;
  kaT5: string;
  marka: string;
  miktar: number;
  aliş: number;
  aL_TUTAR: number;
  aL_DOVIZ: string;
  orj: number;
  stoK_DOVIZ: string;
  orjinaL_TOPLAM: number;
  vade: string;
  usD_TOPLAM: number;
}

// Envanter data types - EXACT match with RAW_ENVANTER columns (48 columns)
export interface EnvanterItem {
  stok_kodu: string;
  stok_adi: string;
  kat1: string;
  kat2: string;
  kat3: string;
  kat4: string;
  kat5: string;
  marka: string;
  urun_sorumlusu: string;
  eldeki_miktar: number;
  usd_maliyet: number;
  son_alistan_gecen_gun: number;
  envanter: number;
  envanter_360: number;
  envanter_240: number;
  envanter_120: number;
  envanter_90: number;
  envanter_60: number;
  envanter_45: number;
  envanter_30: number;
  son_alis_tarihi: string;
  son_alis_fiyat: number;
  son_alis_cari_kodu: string;
  son_alis_cari: string;
  son_alis_miktar: number;
  son_alis_vade: string;
  ciro_3_ay_once: number;
  kar_3_ay_once: number;
  ciro_2_ay_once: number;
  kar_2_ay_once: number;
  ciro_1_ay_once: number;
  kar_1_ay_once: number;
  ciro_mevcut_ay: number;
  kar_mevcut_ay: number;
  ith_ics: string;
  siparis: number;
  sat_adet_3_ay_once: number;
  sat_adet_2_ay_once: number;
  sat_adet_1_ay_once: number;
  sat_adet_mevcut_ay: number;
  siparis_istanbul: number;
  siparis_ankara: number;
  siparis_gaziantep: number;
  siparis_toplam: number;
  stok_istanbul: number;
  stok_ankara: number;
  stok_gaziantep: number;
  stok_toplam: number;
}

// API functions
export const stoklarAPI = {
  getAll: async (params: PaginationParams = {}): Promise<ApiResponse<StokItem>> => {
    // Request exactly the columns that backend returns - no transformation needed
    const requestParams = {
      ...params,
      columns: 'sto_kod,sto_isim,sto_uretici_kodu,bar_kodu,sto_marka,sto_doviz_cinsi,sto_urun_sorkod,sto_kat1_adi,sto_kat2_adi,sto_kat3_adi'
    };
    
    const { data: response } = await apiClient.get('/api/data/stoklar', { params: requestParams });
    
    // Backend returns data in exact format we need - no transformation required
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    // Use data directly from backend since it matches our interface exactly
    const records = response.data.records as StokItem[];

    // Transform pagination structure
    const pagination = response.data.pagination;
    
    return {
      data: records,
      total: pagination.totalRecords,
      page: pagination.currentPage,
      limit: pagination.pageSize,
      totalPages: pagination.totalPages,
    };
  },
};

// Cariler API
export const carilerAPI = {
  getAll: async (params: PaginationParams = {}): Promise<ApiResponse<CariItem>> => {
    // Request exactly the columns that backend returns
    const requestParams = {
      ...params,
      columns: 'cari_kod,cari_unvan,cari_vdaire_no,cari_temsilci_kodu,adr_il,cari_doviz_cinsi'
    };
    
    const { data: response } = await apiClient.get('/api/data/cariler', { params: requestParams });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    // Backend returns data in exact format we need - no transformation required
    const records = response.data.records as CariItem[];

    const pagination = response.data.pagination;
    
    return {
      data: records,
      total: pagination.totalRecords,
      page: pagination.currentPage,
      limit: pagination.pageSize,
      totalPages: pagination.totalPages,
    };
  },
};

// Satislar API
export const satislarAPI = {
  getAll: async (params: PaginationParams = {}): Promise<ApiResponse<SatisItem>> => {
    // Request exactly the columns that backend returns
    const requestParams = {
      ...params,
      columns: 'seri,fatNo,tarih,yil,ay,gun,vade,carI_KODU,carI_UNVANI,satici,temsilci,marka,temelKat,kat1,kat2,kat3,kat4,kat5,stoK_KODU,stoK_ADI,miktar,doviz,alis,satis,usD_ALIS,usD_SATIS,satiS_TUTAR,b_KAR,toplaM_KAR,kaynak,vkn,sevK_ILCE,sevK_IL,sevK_ULKE,carI_ILCE,carI_IL,carI_ULKE,depO_NO,stH_ADR_NO,tesliM_TURU'
    };
    
    const { data: response } = await apiClient.get('/api/data/satislar', { params: requestParams });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    // Backend returns data in exact format we need - no transformation required
    const records = response.data.records as SatisItem[];

    const pagination = response.data.pagination;
    
    return {
      data: records,
      total: pagination.totalRecords,
      page: pagination.currentPage,
      limit: pagination.pageSize,
      totalPages: pagination.totalPages,
    };
  },
};

// Alislar API
export const alislarAPI = {
  getAll: async (params: PaginationParams = {}): Promise<ApiResponse<AlisItem>> => {
    // Request exactly the columns that backend returns
    const requestParams = {
      ...params,
      columns: 'db,donem,yil,ay,tarih,seri,sira,fT_SERI,fT_SIRA,eF_NO,carI_KOD,carI_ADI,stoK_KOD,stoK_ADI,temeL_KATEGORI,kaT1,kaT2,kaT3,kaT4,kaT5,marka,miktar,aliş,aL_TUTAR,aL_DOVIZ,orj,stoK_DOVIZ,orjinaL_TOPLAM,vade,usD_TOPLAM'
    };
    
    const { data: response } = await apiClient.get('/api/data/alislar', { params: requestParams });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    // Backend returns data in exact format we need - no transformation required
    const records = response.data.records as AlisItem[];

    const pagination = response.data.pagination;
    
    return {
      data: records,
      total: pagination.totalRecords,
      page: pagination.currentPage,
      limit: pagination.pageSize,
      totalPages: pagination.totalPages,
    };
  },
};

// Envanter API
export const envanterAPI = {
  getAll: async (params: PaginationParams = {}): Promise<ApiResponse<EnvanterItem>> => {
    // Request exactly the columns that backend returns
    const requestParams = {
      ...params,
      columns: 'stok_kodu,stok_adi,kat1,kat2,kat3,kat4,kat5,marka,urun_sorumlusu,eldeki_miktar,usd_maliyet,son_alistan_gecen_gun,envanter,envanter_360,envanter_240,envanter_120,envanter_90,envanter_60,envanter_45,envanter_30,son_alis_tarihi,son_alis_fiyat,son_alis_cari_kodu,son_alis_cari,son_alis_miktar,son_alis_vade,ciro_3_ay_once,kar_3_ay_once,ciro_2_ay_once,kar_2_ay_once,ciro_1_ay_once,kar_1_ay_once,ciro_mevcut_ay,kar_mevcut_ay,ith_ics,siparis,sat_adet_3_ay_once,sat_adet_2_ay_once,sat_adet_1_ay_once,sat_adet_mevcut_ay,siparis_istanbul,siparis_ankara,siparis_gaziantep,siparis_toplam,stok_istanbul,stok_ankara,stok_gaziantep,stok_toplam'
    };
    
    const { data: response } = await apiClient.get('/api/data/envanter', { params: requestParams });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    // Backend returns data in exact format we need - no transformation required
    const records = response.data.records as EnvanterItem[];

    const pagination = response.data.pagination;
    
    return {
      data: records,
      total: pagination.totalRecords,
      page: pagination.currentPage,
      limit: pagination.pageSize,
      totalPages: pagination.totalPages,
    };
  },
};

// Generic data fetchers for React Query
export const fetchStoklar = async (params: PaginationParams) => {
  return stoklarAPI.getAll(params);
};

export const fetchCariler = async (params: PaginationParams) => {
  return carilerAPI.getAll(params);
};

export const fetchSatislar = async (params: PaginationParams) => {
  return satislarAPI.getAll(params);
};

export const fetchAlislar = async (params: PaginationParams) => {
  return alislarAPI.getAll(params);
};

export const fetchEnvanter = async (params: PaginationParams) => {
  return envanterAPI.getAll(params);
};

// Brand data types - matching the API response
export interface BrandItem {
  id: number;
  name: string;
  record_count: number;
  is_active: boolean;
}

export interface BrandsApiResponse {
  brands: BrandItem[];
  total: number;
  search?: string;
}

// Brands API
export const brandsAPI = {
  getAll: async (params: { search?: string; limit?: number; page?: number } = {}): Promise<BrandsApiResponse> => {
    const { data: response } = await apiClient.get('/api/filters/brands', { params });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as BrandsApiResponse;
  },
};

// Generic brand fetcher for React Query
export const fetchBrands = async (params: { search?: string; limit?: number; page?: number } = {}) => {
  return brandsAPI.getAll(params);
};

// Cari filter data types - Enhanced with transaction stats
export interface CariFilterItem {
  cari_kod: string;
  cari_unvan: string;
  cari_doviz_cinsi: string;
  // Transaction statistics for ranking and display
  total_transactions?: number;
  last_3_months_count?: number;
  last_transaction_date?: string;
}

export interface CarilerApiResponse {
  cariler: CariFilterItem[];
  total: number;
  search?: string;
}

// Cariler Filter API
export const carilerFilterAPI = {
  getAll: async (params: { search?: string; limit?: number; page?: number } = {}): Promise<CarilerApiResponse> => {
    const { data: response } = await apiClient.get('/api/filters/cariler', { params });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as CarilerApiResponse;
  },
};

// Generic cari filter fetcher for React Query - renamed to avoid conflict with data fetcher
export const fetchCarilerFilter = async (params: { search?: string; limit?: number; page?: number } = {}) => {
  return carilerFilterAPI.getAll(params);
};

// Category data types - Hierarchical structure for filtering
export interface CategoryItem {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  parent_id?: string;
  children?: CategoryItem[];
  is_available: boolean;
  product_count: number;
}

export interface CategoriesApiResponse {
  categories: CategoryItem[];
  total: number;
  search?: string;
  hierarchical: CategoryItem[];
}

export interface FilteredCategoryItem {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  parent_id?: string;
  children?: FilteredCategoryItem[];
  is_available: boolean;
  product_count: number;
  filtered_count: number;
  filter_reason?: string;
}

export interface FilteredCategoriesApiResponse {
  categories: FilteredCategoryItem[];
  total: number;
  filtered_total: number;
  applied_filters: {
    brands?: string[];
    cariler?: string[];
    date_range?: {
      start_date?: string;
      end_date?: string;
    };
  };
  hierarchical: FilteredCategoryItem[];
}

// Categories API
export const categoriesAPI = {
  getAll: async (params: { 
    search?: string; 
    limit?: number; 
    flat?: boolean; 
    includeCount?: boolean 
  } = {}): Promise<CategoriesApiResponse> => {
    const { data: response } = await apiClient.get('/api/filters/categories', { params });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as CategoriesApiResponse;
  },

  getFiltered: async (params: { 
    search?: string; 
    limit?: number; 
    flat?: boolean;
    brands?: string[];
    cariler?: string[];
    start_date?: string;
    end_date?: string;
  } = {}): Promise<FilteredCategoriesApiResponse> => {
    // Convert array parameters to comma-separated strings
    const requestParams = {
      ...params,
      brands: params.brands?.length ? params.brands.join(',') : undefined,
      cariler: params.cariler?.length ? params.cariler.join(',') : undefined,
    };

    const { data: response } = await apiClient.get('/api/filters/categories/filtered', { 
      params: requestParams 
    });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as FilteredCategoriesApiResponse;
  }
};

// Generic category fetchers for React Query
export const fetchCategories = async (params: { 
  search?: string; 
  limit?: number; 
  flat?: boolean; 
  includeCount?: boolean 
} = {}) => {
  return categoriesAPI.getAll(params);
};

export const fetchCategoriesFiltered = async (params: { 
  search?: string; 
  limit?: number; 
  flat?: boolean;
  brands?: string[];
  cariler?: string[];
  start_date?: string;
  end_date?: string;
} = {}) => {
  return categoriesAPI.getFiltered(params);
};

// Phase 2: Category Filter API Types and Functions
export interface CategoryFilterItem {
  id: string;
  name: string;
  slug: string;
  full_path: string;
  record_count: number;
  parent_id?: string;
}

export interface CategoryFilterResponse {
  categories: CategoryFilterItem[];
  total: number;
  level: number;
  applied_filters: {
    brands?: string[];
    kategori1?: string;
    kategori2?: string;
    kategori3?: string;
  };
}

// Enhanced brands response with category filtering support
export interface BrandsFilterResponse {
  brands: BrandItem[];
  total: number;
  search?: string;
  applied_filters?: {
    kategori1?: string;
    kategori2?: string;
    kategori3?: string;
  };
}

// Category Filter API - Phase 2 Implementation
export const categoryFiltersAPI = {
  // Get Level 1 categories (optionally filtered by brands)
  getLevel1: async (params: { 
    brands?: string[];
    limit?: number;
  } = {}): Promise<CategoryFilterResponse> => {
    const requestParams = {
      ...params,
      brands: params.brands?.length ? params.brands.join(',') : undefined,
    };

    const { data: response } = await apiClient.get('/api/filters/categories/1', { 
      params: requestParams 
    });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as CategoryFilterResponse;
  },

  // Get Level 2 categories (filtered by Level 1 + brands)
  getLevel2: async (params: { 
    kategori1: string;
    brands?: string[];
    limit?: number;
  }): Promise<CategoryFilterResponse> => {
    const requestParams = {
      ...params,
      brands: params.brands?.length ? params.brands.join(',') : undefined,
    };

    const { data: response } = await apiClient.get('/api/filters/categories/2', { 
      params: requestParams 
    });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as CategoryFilterResponse;
  },

  // Get Level 3 categories (filtered by Level 1,2 + brands)  
  getLevel3: async (params: { 
    kategori1: string;
    kategori2: string;
    brands?: string[];
    limit?: number;
  }): Promise<CategoryFilterResponse> => {
    const requestParams = {
      ...params,
      brands: params.brands?.length ? params.brands.join(',') : undefined,
    };

    const { data: response } = await apiClient.get('/api/filters/categories/3', { 
      params: requestParams 
    });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as CategoryFilterResponse;
  },

  // Get brands filtered by categories (reverse filtering)
  getBrandsByCategories: async (params: { 
    kategori1?: string;
    kategori2?: string;
    kategori3?: string;
    search?: string;
    limit?: number;
    page?: number;
  } = {}): Promise<BrandsFilterResponse> => {
    const { data: response } = await apiClient.get('/api/filters/brands', { params });
    
    if (!response.success || !response.data) {
      throw new Error('Invalid API response');
    }
    
    return response.data as BrandsFilterResponse;
  }
};

// Generic fetchers for React Query - Phase 2
export const fetchCategoriesLevel1 = async (params: { 
  brands?: string[];
  limit?: number;
} = {}) => {
  return categoryFiltersAPI.getLevel1(params);
};

export const fetchCategoriesLevel2 = async (params: { 
  kategori1: string;
  brands?: string[];
  limit?: number;
}) => {
  return categoryFiltersAPI.getLevel2(params);
};

export const fetchCategoriesLevel3 = async (params: { 
  kategori1: string;
  kategori2: string;
  brands?: string[];
  limit?: number;
}) => {
  return categoryFiltersAPI.getLevel3(params);
};

export const fetchBrandsByCategories = async (params: { 
  kategori1?: string;
  kategori2?: string;
  kategori3?: string;
  search?: string;
  limit?: number;
  page?: number;
} = {}) => {
  return categoryFiltersAPI.getBrandsByCategories(params);
};

export default apiClient;