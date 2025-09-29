'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  FieldSetting,
  FieldSettingsListResponse,
  FieldSettingsResponse,
  CreateFieldSettingRequest,
  UpdateFieldSettingRequest,
  SourceTable,
  FieldSettingsFilters
} from '@/types/field-settings';

interface UseFieldSettingsOptions {
  page?: number;
  pageSize?: number;
  autoFetch?: boolean;
  filters?: FieldSettingsFilters;
  onError?: (error: string) => void;
}

interface UseFieldSettingsReturn {
  // Data state
  fieldSettings: FieldSetting[];
  isLoading: boolean;
  isUpdating: boolean;
  isCreating: boolean;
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
  fetchFieldSettings: () => Promise<void>;
  updateFieldSetting: (id: number, data: UpdateFieldSettingRequest) => Promise<boolean>;
  createFieldSetting: (data: CreateFieldSettingRequest) => Promise<boolean>;
  deleteFieldSetting: (id: number) => Promise<boolean>;
  bulkUpdateFieldSettings: (updates: Array<{ id: number; data: UpdateFieldSettingRequest }>) => Promise<boolean>;
  clearError: () => void;
}

export function useFieldSettings(options: UseFieldSettingsOptions = {}): UseFieldSettingsReturn {
  const {
    page = 1,
    pageSize = 200,
    autoFetch = true,
    filters = {},
    onError
  } = options;

  // State
  const [fieldSettings, setFieldSettings] = useState<FieldSetting[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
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

  // Fetch field settings
  const fetchFieldSettings = useCallback(async (retryCount = 0) => {
    try {
      setIsLoading(true);
      setError(null);

      // Build query parameters
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString()
      });

      // Add filters
      if (filters.table_name) params.append('table_name', filters.table_name);
      if (filters.is_visible !== undefined) params.append('is_visible', filters.is_visible.toString());
      if (filters.is_searchable !== undefined) params.append('is_searchable', filters.is_searchable.toString());
      if (filters.search_term) params.append('search', filters.search_term);

      const response = await fetch(`/api/field-settings?${params}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 429 && retryCount < 3) {
          const delay = Math.pow(2, retryCount) * 1000;
          console.warn(`Rate limited, retrying in ${delay}ms (attempt ${retryCount + 1}/3)`);
          await new Promise(resolve => setTimeout(resolve, delay));
          return fetchFieldSettings(retryCount + 1);
        }
        
        const errorMessage = response.status === 429 
          ? 'İstek sınırı aşıldı. Lütfen birkaç saniye bekleyip tekrar deneyin.'
          : `HTTP hatası! durum: ${response.status}`;
        
        throw new Error(errorMessage);
      }

      const result: FieldSettingsListResponse = await response.json();

      if (!result.success) {
        throw new Error('Alan ayarları getirilemedi');
      }

      setFieldSettings(result.data.records);
      setPagination(result.data.pagination);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Bilinmeyen hata oluştu';
      handleError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, JSON.stringify(filters), handleError]);

  // Update field setting
  const updateFieldSetting = useCallback(async (id: number, data: UpdateFieldSettingRequest): Promise<boolean> => {
    try {
      setIsUpdating(true);
      setError(null);

      const response = await fetch(`/api/field-settings/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      const result: FieldSettingsResponse = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Alan ayarı güncellenemedi');
      }

      // Update local state
      setFieldSettings(prev => 
        prev.map(field => field.id === id ? result.data as FieldSetting : field)
      );
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Alan ayarı güncellenemedi';
      handleError(errorMessage);
      return false;
    } finally {
      setIsUpdating(false);
    }
  }, [handleError]);

  // Create field setting
  const createFieldSetting = useCallback(async (data: CreateFieldSettingRequest): Promise<boolean> => {
    try {
      setIsCreating(true);
      setError(null);

      const response = await fetch('/api/field-settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      const result: FieldSettingsResponse = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Alan ayarı oluşturulamadı');
      }

      // Refresh the list
      await fetchFieldSettings(0);
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Alan ayarı oluşturulamadı';
      handleError(errorMessage);
      return false;
    } finally {
      setIsCreating(false);
    }
  }, [fetchFieldSettings, handleError]);

  // Delete field setting
  const deleteFieldSetting = useCallback(async (id: number): Promise<boolean> => {
    try {
      setIsDeleting(true);
      setError(null);

      const response = await fetch(`/api/field-settings/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Alan ayarı silinemedi');
      }

      // Refresh the list
      await fetchFieldSettings(0);
      
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Alan ayarı silinemedi';
      handleError(errorMessage);
      return false;
    } finally {
      setIsDeleting(false);
    }
  }, [fetchFieldSettings, handleError]);

  // Bulk update field settings
  const bulkUpdateFieldSettings = useCallback(async (
    updates: Array<{ id: number; data: UpdateFieldSettingRequest }>
  ): Promise<boolean> => {
    try {
      setIsUpdating(true);
      setError(null);

      const results = await Promise.allSettled(
        updates.map(update => updateFieldSetting(update.id, update.data))
      );

      const successful = results.filter(result => 
        result.status === 'fulfilled' && result.value
      ).length;

      const failed = results.length - successful;

      if (failed > 0) {
        handleError(`${successful} alan güncellendi, ${failed} alan başarısız`);
        return false;
      }

      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Toplu güncelleme başarısız';
      handleError(errorMessage);
      return false;
    } finally {
      setIsUpdating(false);
    }
  }, [updateFieldSetting, handleError]);

  // Auto-fetch on mount and when dependencies change
  useEffect(() => {
    if (autoFetch) {
      fetchFieldSettings(0);
    }
  }, [autoFetch, fetchFieldSettings]);

  return {
    // Data state
    fieldSettings,
    isLoading,
    isUpdating,
    isCreating,
    isDeleting,
    error,
    
    // Pagination
    pagination,
    
    // Actions
    fetchFieldSettings: () => fetchFieldSettings(0),
    updateFieldSetting,
    createFieldSetting,
    deleteFieldSetting,
    bulkUpdateFieldSettings,
    clearError,
  };
}