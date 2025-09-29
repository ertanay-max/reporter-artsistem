'use client';

import React, { useState, useEffect } from 'react';
import { useFieldSettings } from '@/hooks/useFieldSettings';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Settings2,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Save,
  Database,
  Eye,
  EyeOff,
  Filter,
  Link,
  ArrowRight,
  ExternalLink,
  Hash,
  Building2,
  Users,
  DollarSign,
  FileText,
  Calendar,
  Trash2,
  TrendingUp,
  ShoppingCart,
  Package,
  BarChart3
} from 'lucide-react';
import {
  SourceTable,
  FieldSetting,
  UpdateFieldSettingRequest,
  SOURCE_TABLE_LABELS,
  TABLE_COLORS
} from '@/types/field-settings';

interface FieldManagementTabProps {
  className?: string;
}

// Table configuration with icons
const TABLE_CONFIG = {
  'companies': { icon: Building2, label: 'Şirketler' },
  'people': { icon: Users, label: 'Kişiler' },
  'transactions': { icon: DollarSign, label: 'İşlemler' },
  'documents': { icon: FileText, label: 'Belgeler' },
  'events': { icon: Calendar, label: 'Etkinlikler' }
} as const;

export default function FieldManagementTab({ className }: FieldManagementTabProps) {
  // State for filters and UI
  const [selectedTable, setSelectedTable] = useState<SourceTable | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [editingFieldId, setEditingFieldId] = useState<number | null>(null);
  const [editingData, setEditingData] = useState<UpdateFieldSettingRequest>({});
  const [hasChanges, setHasChanges] = useState(false);

  // Build filters for the hook
  const filters = {
    table_name: selectedTable !== 'all' ? selectedTable : undefined,
    search_term: searchTerm || undefined,
    is_visible: visibilityFilter === 'visible' ? true : 
               visibilityFilter === 'hidden' ? false : undefined,
  };

  // Use the field settings hook
  const {
    fieldSettings,
    isLoading,
    isUpdating,
    error,
    pagination,
    fetchFieldSettings,
    updateFieldSetting,
    clearError,
  } = useFieldSettings({
    pageSize: 200, // Show all fields for management
    filters,
    autoFetch: true,
  });

  // Helper functions
  const getTableColor = (tableName: string) => {
    return TABLE_COLORS[tableName as SourceTable] || 'bg-gray-100 text-gray-800 border-gray-200';
  };

  const getTableIcon = (tableName: string) => {
    switch (tableName) {
      case 'raw_satislar':
        return TrendingUp;
      case 'raw_alislar':
        return ShoppingCart;
      case 'raw_envanter':
        return Package;
      case 'raw_cariler':
        return Users;
      case 'raw_stoklar':
        return BarChart3;
      default:
        return Database;
    }
  };

  const handleEdit = (field: FieldSetting) => {
    setEditingFieldId(field.id);
    setEditingData({
      display_name_tr: field.display_name_tr,
      is_visible: field.is_visible,
      is_searchable: field.is_searchable,
      sort_order: field.sort_order
    });
  };

  const handleSave = async () => {
    if (!editingFieldId) return;
    
    const success = await updateFieldSetting(editingFieldId, editingData);
    if (success) {
      setEditingFieldId(null);
      setEditingData({});
    }
  };

  const handleCancel = () => {
    setEditingFieldId(null);
    setEditingData({});
  };

  const handleQuickToggle = async (fieldId: number, field: 'is_visible' | 'is_searchable', currentValue: boolean) => {
    const success = await updateFieldSetting(fieldId, { [field]: !currentValue });
    if (success) {
      setHasChanges(true);
    }
  };

  // Batch operations
  const toggleAllFields = async (field: 'is_visible' | 'is_searchable', value: boolean) => {
    const promises = filteredFields.map(fieldSetting => 
      updateFieldSetting(fieldSetting.id, { [field]: value })
    );
    
    const results = await Promise.all(promises);
    if (results.every(success => success)) {
      setHasChanges(true);
      fetchFieldSettings();
    }
  };


  // Filter fields based on current table selection
  const filteredFields = fieldSettings.filter(field => {
    if (selectedTable !== 'all' && field.table_name !== selectedTable) return false;
    if (searchTerm && !field.column_name.toLowerCase().includes(searchTerm.toLowerCase()) && 
        !field.display_name_tr.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    if (visibilityFilter === 'visible' && !field.is_visible) return false;
    if (visibilityFilter === 'hidden' && field.is_visible) return false;
    return true;
  });

  // Statistics
  const filteredStats = {
    total: filteredFields.length,
    visible: filteredFields.filter(f => f.is_visible).length,
    searchable: filteredFields.filter(f => f.is_searchable).length,
    byTable: fieldSettings.reduce((acc, field) => {
      acc[field.table_name] = (acc[field.table_name] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  };

  // Get unique tables from fieldSettings
  const availableTables = Array.from(new Set(fieldSettings.map(f => f.table_name)));
  const visibleFieldsInCurrentTable = selectedTable === 'all' 
    ? filteredStats.visible 
    : filteredFields.filter(f => f.is_visible).length;

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>{error}</span>
            <button 
              onClick={clearError}
              className="text-sm underline hover:no-underline ml-4"
            >
              Kapat
            </button>
          </AlertDescription>
        </Alert>
      )}

      {/* Header - Simplified Field Management */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Settings2 className="h-6 w-6" />
            Alan Yönetimi
          </h1>
          <p className="text-muted-foreground">Tüm sistem alanlarını yönetin ve Türkçe etiketlerini düzenleyin</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={fetchFieldSettings}
            disabled={isLoading}
            className="h-8 text-xs"
          >
            <RefreshCw className={`h-3 w-3 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
            Yenile
          </Button>
        </div>
      </div>

      {/* Main Layout - Database Page Style */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Side - Table Selection */}
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Database className="h-4 w-4" />
            Tablolar
          </h3>
          <div className="space-y-2">
            <Button
              variant={selectedTable === 'all' ? "default" : "ghost"}
              onClick={() => setSelectedTable('all')}
              className="w-full justify-start h-8 text-xs"
            >
              <Settings2 className="h-3 w-3 mr-2" />
              Tüm Tablolar
              <Badge variant="secondary" className="ml-auto h-4 px-1">
                {pagination?.totalRecords || fieldSettings.length}
              </Badge>
            </Button>
            {availableTables.map((tableName) => {
              const TableIcon = getTableIcon(tableName);
              // Get actual count from all loaded fieldSettings
              const count = filteredStats.byTable[tableName] || 0;
              
              return (
                <Button
                  key={tableName}
                  variant={selectedTable === tableName ? "default" : "ghost"}
                  onClick={() => setSelectedTable(tableName as SourceTable)}
                  className="w-full justify-start h-8 text-xs"
                >
                  <TableIcon className="h-3 w-3 mr-2" />
                  {SOURCE_TABLE_LABELS[tableName as SourceTable]}
                  <Badge variant="secondary" className="ml-auto h-4 px-1">
                    {count}
                  </Badge>
                </Button>
              );
            })}
          </div>
        </Card>

        {/* Right Side - Field Configuration */}
        <Card className="p-4 lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Settings2 className="h-4 w-4" />
              {selectedTable === 'all' ? 'Tüm Alanlar' : `${SOURCE_TABLE_LABELS[selectedTable as SourceTable]} Alanları`}
            </h3>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Eye className="h-3 w-3" />
              {visibleFieldsInCurrentTable} / {filteredFields.length} görünür
            </div>
          </div>

          {/* Search and Controls */}
          <div className="flex items-center justify-between mb-4">
            <Input
              placeholder="Alan ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-48 h-7 text-xs"
            />
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => toggleAllFields('is_visible', true)}
                className="h-7 text-xs px-2"
                disabled={isUpdating}
              >
                <Eye className="h-3 w-3 mr-1" />
                Tümü
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => toggleAllFields('is_visible', false)}
                className="h-7 text-xs px-2"
                disabled={isUpdating}
              >
                <EyeOff className="h-3 w-3 mr-1" />
                Hiçbiri
              </Button>
            </div>
          </div>

          {/* Field List - Compact Grid Layout */}
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">Yükleniyor...</span>
            </div>
          ) : filteredFields.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Settings2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-xs">Arama kriterinize uygun alan bulunamadı</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-96 overflow-y-auto">
              {filteredFields.map((field) => (
                <div 
                  key={field.id} 
                  className={`flex items-center gap-2 p-2 border rounded-lg hover:bg-accent/50 transition-colors ${
                    field.is_visible ? 'bg-background' : 'bg-muted/20'
                  }`}
                >
                  <Switch
                    checked={field.is_visible}
                    onCheckedChange={() => handleQuickToggle(field.id, 'is_visible', field.is_visible)}
                    disabled={isUpdating}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 mb-1">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono truncate max-w-24">
                        {field.column_name}
                      </code>
                      {field.is_searchable && (
                        <Badge variant="secondary" className="text-xs px-1 h-4" title="Aranabilir alan">
                          <Search className="h-2 w-2" />
                        </Badge>
                      )}
                      {field.sort_order > 0 && (
                        <Badge variant="outline" className="text-xs px-1 h-4" title={`Sıra: ${field.sort_order}`}>
                          {field.sort_order}
                        </Badge>
                      )}
                      <div className="ml-auto">
                        {field.is_visible ? (
                          <Eye className="h-3 w-3 text-primary" />
                        ) : (
                          <EyeOff className="h-3 w-3 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                    <Input
                      value={field.display_name_tr}
                      onChange={(e) => {
                        // Direct update for display name
                        updateFieldSetting(field.id, { display_name_tr: e.target.value });
                      }}
                      className="h-6 text-xs w-full"
                      placeholder={field.column_name}
                    />
                    
                    {/* Additional controls for searchable and sort_order */}
                    <div className="flex items-center gap-1 mt-1">
                      <div className="flex items-center gap-1">
                        <Switch
                          checked={field.is_searchable}
                          onCheckedChange={() => handleQuickToggle(field.id, 'is_searchable', field.is_searchable)}
                          disabled={isUpdating}
                          className="scale-75"
                        />
                        <span className="text-xs text-muted-foreground">Aranabilir</span>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <span className="text-xs text-muted-foreground">Sıra:</span>
                        <Input
                          type="number"
                          value={field.sort_order}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 0;
                            updateFieldSetting(field.id, { sort_order: value });
                          }}
                          className="h-5 text-xs w-12 text-center"
                          min="0"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Info Card - Field Management */}
      <Card className="p-4 border-primary/20 bg-primary/5">
        <div className="flex items-start gap-3">
          <div className="bg-primary text-primary-foreground rounded-full p-1">
            <Settings2 className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-semibold mb-1">
              Alan Yönetim Sistemi
            </h4>
            <p className="text-xs text-muted-foreground mb-2">
              {fieldSettings.length} sistem alanının merkezi yönetimi. Tüm rapor sistemleri buradan beslenir.
            </p>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li className="flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3 text-green-600" />
                Merkezi kontrol - Tüm alanlar tek yerden yönetilir
              </li>
              <li className="flex items-center gap-1">
                <Eye className="h-3 w-3 text-blue-600" />
                Görünürlük ayarları - Alan aktif/pasif durumu
              </li>
              <li className="flex items-center gap-1">
                <Search className="h-3 w-3 text-purple-600" />
                Arama özelliği - Hangi alanlar aranabilir
              </li>
              <li className="flex items-center gap-1">
                <Hash className="h-3 w-3 text-orange-600" />
                Sıralama düzeni - Alanların gösterim sırası
              </li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-blue-600" />
            <span className="text-xs font-medium">Toplam Alan</span>
          </div>
          <div className="text-lg font-bold">{fieldSettings.length}</div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium">Görünür</span>
          </div>
          <div className="text-lg font-bold">{filteredStats.visible}</div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-purple-600" />
            <span className="text-xs font-medium">Aranabilir</span>
          </div>
          <div className="text-lg font-bold">{filteredStats.searchable}</div>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-orange-600" />
            <span className="text-xs font-medium">Tablo Sayısı</span>
          </div>
          <div className="text-lg font-bold">{availableTables.length}</div>
        </Card>
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {pagination.totalRecords} alandan {fieldSettings.length} tanesi gösteriliyor
          </div>
          <div className="text-sm text-muted-foreground">
            Sayfa {pagination.currentPage} / {pagination.totalPages}
          </div>
        </div>
      )}
    </div>
  );
}