/**
 * TanStack Query Configuration for Turkish Business Reporter
 * Optimized for large dataset performance with intelligent caching
 */

import { QueryClient, QueryClientConfig } from '@tanstack/react-query';

// Optimized configuration for large datasets (2M+ records)
const queryClientConfig: QueryClientConfig = {
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes - data considered fresh
      gcTime: 10 * 60 * 1000, // 10 minutes - garbage collection time
      retry: 3, // Retry failed requests 3 times
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff
      refetchOnWindowFocus: false, // Don't refetch on window focus for performance
      refetchOnReconnect: true, // Refetch when connection is restored
      networkMode: 'offlineFirst', // Support offline functionality
    },
    mutations: {
      retry: 1, // Retry mutations once
      networkMode: 'offlineFirst',
    },
  },
};

// Create and export the query client
export const queryClient = new QueryClient(queryClientConfig);

// Query keys factory for consistent key management
export const queryKeys = {
  // Sales data queries
  sales: {
    all: ['sales'] as const,
    lists: () => [...queryKeys.sales.all, 'list'] as const,
    list: (filters: Record<string, any>) => [...queryKeys.sales.lists(), filters] as const,
    details: () => [...queryKeys.sales.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.sales.details(), id] as const,
  },
  
  // Purchases data queries
  purchases: {
    all: ['purchases'] as const,
    lists: () => [...queryKeys.purchases.all, 'list'] as const,
    list: (filters: Record<string, any>) => [...queryKeys.purchases.lists(), filters] as const,
    details: () => [...queryKeys.purchases.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.purchases.details(), id] as const,
  },
  
  // Inventory data queries
  inventory: {
    all: ['inventory'] as const,
    lists: () => [...queryKeys.inventory.all, 'list'] as const,
    list: (filters: Record<string, any>) => [...queryKeys.inventory.lists(), filters] as const,
    details: () => [...queryKeys.inventory.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.inventory.details(), id] as const,
  },
  
  // Stock master data queries
  stockMaster: {
    all: ['stock-master'] as const,
    lists: () => [...queryKeys.stockMaster.all, 'list'] as const,
    list: (filters: Record<string, any>) => [...queryKeys.stockMaster.lists(), filters] as const,
    details: () => [...queryKeys.stockMaster.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.stockMaster.details(), id] as const,
  },
  
  // Customer data queries
  customers: {
    all: ['customers'] as const,
    lists: () => [...queryKeys.customers.all, 'list'] as const,
    list: (filters: Record<string, any>) => [...queryKeys.customers.lists(), filters] as const,
    details: () => [...queryKeys.customers.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.customers.details(), id] as const,
  },
  
  // System queries
  system: {
    health: ['system', 'health'] as const,
    syncStatus: ['system', 'sync-status'] as const,
  },
} as const;

export default queryClient;