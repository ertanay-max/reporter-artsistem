'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  CommonField,
  CommonFieldsListResponse,
  CommonFieldResponse,
  CreateCommonFieldRequest,
  UpdateCommonFieldRequest,
  TableFieldsResponse,
  TableField,
  SourceTable
} from '@/types/common-fields';

interface UseCommonFieldsOptions {
  page?: number;
  pageSize?: number;
  autoFetch?: boolean;
  onError?: (error: string) => void;
}

interface UseCommonFieldsReturn {
  // Data state
  commonFields: CommonField[];
  tableFields: { [tableName: string]: TableField[] };
  isLoading: boolean;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
  error: string | null;
  
  // Pagination
  pagination: {
    currentPage: number;
    pageSize: number;
    totalRecords: number;
    totalPages: number;
  } | null;
  
  // Actions
  fetchCommonFields: () => Promise<void>;
  fetchTableFields: () => Promise<void>;
  createCommonField: (data: CreateCommonFieldRequest) => Promise<boolean>;
  updateCommonField: (id: number, data: UpdateCommonFieldRequest) => Promise<boolean>;
  deleteCommonField: (id: number) => Promise<boolean>;
  clearError: () => void;
}

export function useCommonFields(options: UseCommonFieldsOptions = {}): UseCommonFieldsReturn {
  const {
    page = 1,
    pageSize = 10,
    autoFetch = true,
    onError
  } = options;

  // State
  const [commonFields, setCommonFields] = useState<CommonField[]>([]);
  const [tableFields, setTableFields] = useState<{ [tableName: string]: TableField[] }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<{
    currentPage: number;
    pageSize: number;
    totalRecords: number;
    totalPages: number;
  } | null>(null);

  // Error handler
  const handleError = useCallback((err: string) => {
    setError(err);
    onError?.(err);
  }, [onError]);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Fetch common fields
  const fetchCommonFields = useCallback(async (retryCount = 0) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch(
        `/api/common-fields?page=${page}&pageSize=${pageSize}&is_active=true`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        if (response.status === 429 && retryCount < 3) {
          // Rate limited - retry with exponential backoff
          const delay = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
          console.warn(`Rate limited, retrying in ${delay}ms (attempt ${retryCount + 1}/3)`);
          
          await new Promise(resolve => setTimeout(resolve, delay));
          return fetchCommonFields(retryCount + 1);
        }
        
        const errorMessage = response.status === 429 
          ? 'İstek sınırı aşıldı. Lütfen birkaç saniye bekleyip tekrar deneyin.'
          : `HTTP hatası! durum: ${response.status}`;
        
        throw new Error(errorMessage);
      }

      const result: CommonFieldsListResponse = await response.json();

      if (!result.success) {
        throw new Error('Ortak alanlar getirilemedi');
      }

      setCommonFields(result.data.records);
      setPagination(result.data.pagination);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Bilinmeyen hata oluştu';
      handleError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, handleError]);

  // Fetch table fields
  const fetchTableFields = useCallback(async (retryCount = 0) => {
    try {
      setError(null);

      const response = await fetch('/api/common-fields/tables', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 429 && retryCount < 3) {
          // Rate limited - retry with exponential backoff
          const delay = Math.pow(2, retryCount) * 1000; // 1s, 2s, 4s
          console.warn(`Rate limited, retrying in ${delay}ms (attempt ${retryCount + 1}/3)`);
          
          await new Promise(resolve => setTimeout(resolve, delay));
          return fetchTableFields(retryCount + 1);
        }
        
        const errorMessage = response.status === 429 
          ? 'İstek sınırı aşıldı. Lütfen birkaç saniye bekleyip tekrar deneyin.'
          : `HTTP hatası! durum: ${response.status}`;
        
        throw new Error(errorMessage);
      }

      const result: TableFieldsResponse = await response.json();

      if (!result.success) {
        throw new Error('Tablo alanları getirilemedi');
      }

      setTableFields(result.data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Tablo alanları getirilemedi';
      handleError(errorMessage);
    }
  }, [handleError]);

  // Create common field
  const createCommonField = useCallback(async (data: CreateCommonFieldRequest): Promise<boolean> => {
    try {
      setIsCreating(true);
      setError(null);

      const response = await fetch('/api/common-fields', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result: CommonFieldResponse = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Ortak alan oluşturulamadı');
      }

      // Refresh the list
      await fetchCommonFields(0);
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Ortak alan oluşturulamadı';
      handleError(errorMessage);
      return false;
    } finally {
      setIsCreating(false);
    }
  }, [fetchCommonFields, handleError]);

  // Update common field
  const updateCommonField = useCallback(async (id: number, data: UpdateCommonFieldRequest): Promise<boolean> => {
    try {
      setIsUpdating(true);
      setError(null);

      const response = await fetch(`/api/common-fields/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result: CommonFieldResponse = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Ortak alan güncellenemedi');
      }

      // Refresh the list
      await fetchCommonFields(0);
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Ortak alan güncellenemedi';
      handleError(errorMessage);
      return false;
    } finally {
      setIsUpdating(false);
    }
  }, [fetchCommonFields, handleError]);

  // Delete common field
  const deleteCommonField = useCallback(async (id: number): Promise<boolean> => {
    try {
      setIsDeleting(true);
      setError(null);

      const response = await fetch(`/api/common-fields/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Ortak alan silinemedi');
      }

      // Refresh the list
      await fetchCommonFields(0);
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Ortak alan silinemedi';
      handleError(errorMessage);
      return false;
    } finally {
      setIsDeleting(false);
    }
  }, [fetchCommonFields, handleError]);

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetch) {
      fetchCommonFields(0);
      fetchTableFields(0);
    }
  }, [autoFetch, fetchCommonFields, fetchTableFields]);

  return {
    // Data state
    commonFields,
    tableFields,
    isLoading,
    isCreating,
    isUpdating,
    isDeleting,
    error,
    
    // Pagination
    pagination,
    
    // Actions
    fetchCommonFields: () => fetchCommonFields(0),
    fetchTableFields: () => fetchTableFields(0),
    createCommonField,
    updateCommonField,
    deleteCommonField,
    clearError,
  };
}