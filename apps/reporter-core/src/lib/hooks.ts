/**
 * Custom React Hooks for Turkish Business Reporter
 * Provides state management, data fetching, and real-time updates with TanStack Query
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from './query-client';
import {
  UseApiState,
  UseApiQuery,
  UseSyncState,
  SalesTransaction,
  PurchaseTransaction,
  InventoryItem,
  StockMaster,
  Customer,
  SalesQueryParams,
  PurchasesQueryParams,
  InventoryQueryParams,
  StockMasterQueryParams,
  CustomerQueryParams,
  SyncRequest,
  SyncStatus,
  ApiResponse,
  PaginationInfo,
  LoadingState,
  DataEndpoint,
} from './types';
import apiClient, { 
  salesApi, 
  purchasesApi, 
  inventoryApi, 
  stockMasterApi, 
  customersApi,
  systemApi 
} from './api-client';

// =====================================================================================
// Base API Hook
// =====================================================================================

/**
 * Base hook for API data fetching with error handling and loading states
 */
export function useApiState<T = any>(
  fetcher: () => Promise<ApiResponse<T>>,
  dependencies: any[] = []
): UseApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  const fetchData = useCallback(async () => {
    if (!isMountedRef.current) return;
    
    setLoading(true);
    setError(null);

    try {
      const response = await fetcher();
      
      if (!isMountedRef.current) return;
      
      if (response.success) {
        setData(response.data);
      } else {
        setError(response.error?.message || 'Failed to fetch data');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, dependencies);

  const refresh = useCallback(async () => {
    await fetchData();
  }, [fetchData]);

  const mutate = useCallback((newData: T) => {
    setData(newData);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return {
    data,
    loading,
    error,
    refresh,
    mutate,
  };
}

// =====================================================================================
// Query Hook with Pagination and Filtering
// =====================================================================================

/**
 * Advanced hook for paginated data with filtering and sync capabilities
 */
export function useApiQuery<T = any, P = any>(
  endpoint: DataEndpoint,
  initialFilters: P = {} as P
): UseApiQuery<T[]> {
  const [data, setData] = useState<T[] | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo | undefined>();
  const [filters, setFilters] = useState<P>(initialFilters);
  const [syncStatus, setSyncStatus] = useState<SyncStatus['status']>('idle');
  
  const isMountedRef = useRef(true);

  // Get appropriate API function based on endpoint
  const getApiFunction = useCallback(() => {
    switch (endpoint) {
      case 'sales':
        return salesApi.get;
      case 'purchases':
        return purchasesApi.get;
      case 'inventory':
        return inventoryApi.get;
      case 'stock-master':
        return stockMasterApi.get;
      case 'customers':
        return customersApi.get;
      default:
        throw new Error(`Unknown endpoint: ${endpoint}`);
    }
  }, [endpoint]);

  const getSyncFunction = useCallback(() => {
    switch (endpoint) {
      case 'sales':
        return salesApi.sync;
      case 'purchases':
        return purchasesApi.sync;
      case 'inventory':
        return inventoryApi.sync;
      case 'stock-master':
        return stockMasterApi.sync;
      case 'customers':
        return customersApi.sync;
      default:
        throw new Error(`Unknown endpoint: ${endpoint}`);
    }
  }, [endpoint]);

  const fetchData = useCallback(async () => {
    if (!isMountedRef.current) return;
    
    setLoading(true);
    setError(null);

    try {
      const apiFunction = getApiFunction();
      const response = await apiFunction(filters as any);
      
      if (!isMountedRef.current) return;
      
      if (response.success) {
        setData(response.data);
        setPagination(response.pagination);
      } else {
        setError(response.error?.message || 'Failed to fetch data');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [filters, getApiFunction]);

  const refresh = useCallback(async () => {
    await fetchData();
  }, [fetchData]);

  const mutate = useCallback((newData: T[]) => {
    setData(newData);
  }, []);

  const setPage = useCallback((page: number) => {
    setFilters(prev => ({ ...prev, page } as P));
  }, []);

  const setLimit = useCallback((limit: number) => {
    setFilters(prev => ({ ...prev, limit, page: 1 } as P));
  }, []);

  const sync = useCallback(async (request: SyncRequest = {}) => {
    if (!isMountedRef.current) return;
    
    setSyncStatus('syncing');
    
    try {
      const syncFunction = getSyncFunction();
      const response = await syncFunction(request);
      
      if (!isMountedRef.current) return;
      
      if (response.success) {
        setSyncStatus('success');
        // Refresh data after successful sync
        await fetchData();
      } else {
        setSyncStatus('error');
        setError(response.message || 'Sync failed');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      
      setSyncStatus('error');
      setError(err instanceof Error ? err.message : 'Sync failed');
    }

    // Reset sync status after 3 seconds
    setTimeout(() => {
      if (isMountedRef.current) {
        setSyncStatus('idle');
      }
    }, 3000);
  }, [getSyncFunction, fetchData]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  return {
    data,
    loading,
    error,
    pagination,
    filters,
    setFilters,
    setPage,
    setLimit,
    refresh,
    mutate,
    sync,
    syncStatus,
  };
}

// =====================================================================================
// Specialized Data Hooks
// =====================================================================================

/**
 * Hook for sales data with Turkish business logic - Enhanced with TanStack Query
 */
export function useSalesData(initialFilters: SalesQueryParams = {}) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    page: 1,
    limit: 50,
    ...initialFilters,
  });

  const {
    data: response,
    isLoading: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.sales.list(filters),
    queryFn: () => salesApi.get(filters),
    staleTime: 2 * 60 * 1000, // 2 minutes for sales data
    gcTime: 5 * 60 * 1000, // 5 minutes cache
  });

  const syncMutation = useMutation({
    mutationFn: (request: SyncRequest) => salesApi.sync(request),
    onSuccess: () => {
      // Invalidate all sales queries after successful sync
      queryClient.invalidateQueries({ queryKey: queryKeys.sales.all });
    },
  });

  const setPage = useCallback((page: number) => {
    setFilters(prev => ({ ...prev, page }));
  }, []);

  const setLimit = useCallback((limit: number) => {
    setFilters(prev => ({ ...prev, limit, page: 1 }));
  }, []);

  const sync = useCallback(async (request: SyncRequest = {}) => {
    return syncMutation.mutateAsync(request);
  }, [syncMutation]);

  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const mutate = useCallback((newData: SalesTransaction[]) => {
    queryClient.setQueryData(queryKeys.sales.list(filters), {
      ...response,
      data: newData,
    });
  }, [queryClient, response, filters]);

  return {
    data: response?.data || null,
    loading,
    error: queryError?.message || null,
    pagination: response?.pagination,
    filters,
    setFilters,
    setPage,
    setLimit,
    refresh,
    mutate,
    sync,
    syncStatus: syncMutation.isPending ? 'syncing' as const : 
                syncMutation.isSuccess ? 'success' as const :
                syncMutation.isError ? 'error' as const : 'idle' as const,
  };
}

/**
 * Hook for purchases data - Enhanced with TanStack Query
 */
export function usePurchasesData(initialFilters: PurchasesQueryParams = {}) {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    page: 1,
    limit: 50,
    ...initialFilters,
  });

  const {
    data: response,
    isLoading: loading,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.purchases.list(filters),
    queryFn: () => purchasesApi.get(filters),
    staleTime: 3 * 60 * 1000, // 3 minutes for purchases data
    gcTime: 7 * 60 * 1000, // 7 minutes cache
  });

  const syncMutation = useMutation({
    mutationFn: (request: SyncRequest) => purchasesApi.sync(request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.purchases.all });
    },
  });

  const setPage = useCallback((page: number) => {
    setFilters(prev => ({ ...prev, page }));
  }, []);

  const setLimit = useCallback((limit: number) => {
    setFilters(prev => ({ ...prev, limit, page: 1 }));
  }, []);

  const sync = useCallback(async (request: SyncRequest = {}) => {
    return syncMutation.mutateAsync(request);
  }, [syncMutation]);

  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const mutate = useCallback((newData: PurchaseTransaction[]) => {
    queryClient.setQueryData(queryKeys.purchases.list(filters), {
      ...response,
      data: newData,
    });
  }, [queryClient, response, filters]);

  return {
    data: response?.data || null,
    loading,
    error: queryError?.message || null,
    pagination: response?.pagination,
    filters,
    setFilters,
    setPage,
    setLimit,
    refresh,
    mutate,
    sync,
    syncStatus: syncMutation.isPending ? 'syncing' as const : 
                syncMutation.isSuccess ? 'success' as const :
                syncMutation.isError ? 'error' as const : 'idle' as const,
  };
}

/**
 * Hook for inventory data
 */
export function useInventoryData(initialFilters: InventoryQueryParams = {}) {
  return useApiQuery<InventoryItem, InventoryQueryParams>('inventory', {
    page: 1,
    limit: 50,
    ...initialFilters,
  });
}

/**
 * Hook for stok kartı data
 */
export function useStockMasterData(initialFilters: StockMasterQueryParams = {}) {
  return useApiQuery<StockMaster, StockMasterQueryParams>('stock-master', {
    page: 1,
    limit: 50,
    ...initialFilters,
  });
}

/**
 * Hook for customers data
 */
export function useCustomersData(initialFilters: CustomerQueryParams = {}) {
  return useApiQuery<Customer, CustomerQueryParams>('customers', {
    page: 1,
    limit: 50,
    ...initialFilters,
  });
}

// =====================================================================================
// Sync Management Hook
// =====================================================================================

/**
 * Hook for managing sync operations across all endpoints
 */
export function useSyncManagement(): UseSyncState & {
  syncAll: () => Promise<void>;
  syncEndpoint: (endpoint: DataEndpoint, request?: SyncRequest) => Promise<void>;
  getAllSyncStatus: () => Promise<void>;
  syncStatuses: Record<DataEndpoint, SyncStatus['status']>;
} {
  const [status, setStatus] = useState<SyncStatus['status']>('idle');
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [syncStatuses, setSyncStatuses] = useState<Record<DataEndpoint, SyncStatus['status']>>({
    sales: 'idle',
    purchases: 'idle',
    inventory: 'idle',
    'stock-master': 'idle',
    customers: 'idle',
  });

  const abortControllerRef = useRef<AbortController | null>(null);

  const updateSyncStatus = useCallback((endpoint: DataEndpoint, newStatus: SyncStatus['status']) => {
    setSyncStatuses(prev => ({ ...prev, [endpoint]: newStatus }));
  }, []);

  const syncEndpoint = useCallback(async (endpoint: DataEndpoint, request: SyncRequest = {}) => {
    updateSyncStatus(endpoint, 'syncing');
    
    try {
      let syncFunction;
      switch (endpoint) {
        case 'sales':
          syncFunction = salesApi.sync;
          break;
        case 'purchases':
          syncFunction = purchasesApi.sync;
          break;
        case 'inventory':
          syncFunction = inventoryApi.sync;
          break;
        case 'stock-master':
          syncFunction = stockMasterApi.sync;
          break;
        case 'customers':
          syncFunction = customersApi.sync;
          break;
        default:
          throw new Error(`Unknown endpoint: ${endpoint}`);
      }

      const response = await syncFunction(request);
      
      if (response.success) {
        updateSyncStatus(endpoint, 'success');
      } else {
        updateSyncStatus(endpoint, 'error');
      }
    } catch (error) {
      updateSyncStatus(endpoint, 'error');
      throw error;
    }

    // Reset status after 3 seconds
    setTimeout(() => {
      updateSyncStatus(endpoint, 'idle');
    }, 3000);
  }, [updateSyncStatus]);

  const syncAll = useCallback(async (request: SyncRequest = {}) => {
    setStatus('syncing');
    setProgress(0);
    
    const endpoints: DataEndpoint[] = ['sales', 'purchases', 'inventory', 'stock-master', 'customers'];
    const totalEndpoints = endpoints.length;
    
    abortControllerRef.current = new AbortController();

    try {
      for (let i = 0; i < endpoints.length; i++) {
        if (abortControllerRef.current?.signal.aborted) {
          setStatus('idle');
          return;
        }

        const endpoint = endpoints[i];
        await syncEndpoint(endpoint, request);
        
        setProgress(((i + 1) / totalEndpoints) * 100);
      }

      setStatus('success');
      setLastSync(new Date().toISOString());
    } catch (error) {
      setStatus('error');
      throw error;
    }

    // Reset status after 3 seconds
    setTimeout(() => {
      setStatus('idle');
      setProgress(0);
    }, 3000);
  }, [syncEndpoint]);

  const sync = useCallback(async (request: SyncRequest = {}) => {
    await syncAll(request);
  }, [syncAll]);

  const cancel = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setStatus('idle');
      setProgress(0);
    }
  }, []);

  const getAllSyncStatus = useCallback(async () => {
    try {
      const response = await systemApi.syncStatus();
      if (response.success) {
        // Update sync statuses based on server response
        const serverStatuses = response.data;
        setSyncStatuses({
          sales: serverStatuses.sales?.status || 'idle',
          purchases: serverStatuses.purchases?.status || 'idle',
          inventory: serverStatuses.inventory?.status || 'idle',
          'stock-master': serverStatuses.stockMaster?.status || 'idle',
          customers: serverStatuses.customers?.status || 'idle',
        });
      }
    } catch (error) {
      console.error('Failed to get sync status:', error);
    }
  }, []);

  return {
    status,
    lastSync,
    progress,
    sync,
    cancel,
    syncAll,
    syncEndpoint,
    getAllSyncStatus,
    syncStatuses,
  };
}

// =====================================================================================
// System Health Hook
// =====================================================================================

/**
 * Hook for monitoring system health and status
 */
export function useSystemHealth() {
  const [healthData, setHealthData] = useState<{
    database: boolean;
    api: boolean;
    services: Record<string, boolean>;
    timestamp: string;
  } | null>(null);
  const [isHealthy, setIsHealthy] = useState<boolean>(false);
  const [lastCheck, setLastCheck] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    try {
      const response = await systemApi.health();
      if (response.success) {
        setHealthData(response.data);
        setIsHealthy(
          response.data.database && 
          response.data.api && 
          Object.values(response.data.services).every(status => status)
        );
        setLastCheck(new Date().toISOString());
      }
    } catch (error) {
      setIsHealthy(false);
      console.error('Health check failed:', error);
    }
  }, []);

  // Check health on mount and every 30 seconds
  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, [checkHealth]);

  return {
    healthData,
    isHealthy,
    lastCheck,
    checkHealth,
  };
}

// =====================================================================================
// Local Storage Hook
// =====================================================================================

/**
 * Hook for persisting state in localStorage with type safety
 */
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => {
    if (typeof window === 'undefined') {
      return initialValue;
    }

    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  });

  const setValue = useCallback((value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
      }
    } catch (error) {
      console.error(`Error setting localStorage key "${key}":`, error);
    }
  }, [key, storedValue]);

  const removeValue = useCallback(() => {
    try {
      setStoredValue(initialValue);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(key);
      }
    } catch (error) {
      console.error(`Error removing localStorage key "${key}":`, error);
    }
  }, [key, initialValue]);

  return [storedValue, setValue, removeValue] as const;
}

// =====================================================================================
// Debounce Hook
// =====================================================================================

/**
 * Hook for debouncing values (useful for search inputs)
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}