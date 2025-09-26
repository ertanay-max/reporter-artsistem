'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { 
  Calendar, 
  Database, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  XCircle,
  Eye,
  EyeOff
} from 'lucide-react';

interface QuarterData {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  tableName: 'satislar' | 'alislar';
  status: 'available' | 'empty' | 'processing' | 'failed' | 'not-processed';
  recordCount?: number;
  lastProcessed?: string;
  responseTime?: number;
}

interface DataAvailabilityTimelineProps {
  startYear: number;
  endYear: number;
  quarterData: QuarterData[];
  currentProcessing?: {
    year: number;
    quarter: number;
    tableName: string;
  };
  onQuarterClick?: (year: number, quarter: number, tableName: string) => void;
  showLegend?: boolean;
}

const STATUS_CONFIG = {
  'available': {
    color: 'bg-green-500',
    hoverColor: 'hover:bg-green-600',
    textColor: 'text-green-800',
    bgColor: 'bg-green-100',
    icon: CheckCircle,
    label: 'Veri Mevcut'
  },
  'empty': {
    color: 'bg-red-500',
    hoverColor: 'hover:bg-red-600',
    textColor: 'text-red-800',
    bgColor: 'bg-red-100',
    icon: AlertCircle,
    label: 'Boş/Veri Yok'
  },
  'processing': {
    color: 'bg-yellow-500 animate-pulse',
    hoverColor: 'hover:bg-yellow-600',
    textColor: 'text-yellow-800',
    bgColor: 'bg-yellow-100',
    icon: Clock,
    label: 'İşleniyor'
  },
  'failed': {
    color: 'bg-orange-500',
    hoverColor: 'hover:bg-orange-600',
    textColor: 'text-orange-800',
    bgColor: 'bg-orange-100',
    icon: XCircle,
    label: 'Hata'
  },
  'not-processed': {
    color: 'bg-gray-300',
    hoverColor: 'hover:bg-gray-400',
    textColor: 'text-gray-700',
    bgColor: 'bg-gray-100',
    icon: Clock,
    label: 'İşlenmedi'
  }
};

const TABLE_DISPLAY_NAMES = {
  'alislar': 'Alışlar',
  'satislar': 'Satışlar'
};

export function DataAvailabilityTimeline({ 
  startYear, 
  endYear, 
  quarterData, 
  currentProcessing,
  onQuarterClick,
  showLegend = true
}: DataAvailabilityTimelineProps) {
  const [selectedTable, setSelectedTable] = useState<'all' | 'alislar' | 'satislar'>('all');
  const [hoveredQuarter, setHoveredQuarter] = useState<string | null>(null);

  // Generate years array
  const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);
  const quarters = [1, 2, 3, 4] as const;

  // Get quarter data for specific year, quarter, and table
  const getQuarterData = (year: number, quarter: number, tableName: 'alislar' | 'satislar'): QuarterData => {
    const found = quarterData.find(q => 
      q.year === year && 
      q.quarter === quarter && 
      q.tableName === tableName
    );

    if (found) return found;

    // Check if currently processing
    if (currentProcessing && 
        currentProcessing.year === year && 
        currentProcessing.quarter === quarter && 
        currentProcessing.tableName === tableName) {
      return {
        year,
        quarter,
        tableName,
        status: 'processing'
      };
    }

    // Default to not processed
    return {
      year,
      quarter,
      tableName,
      status: 'not-processed'
    };
  };

  // Get statistics
  const getStatistics = () => {
    const stats = {
      available: 0,
      empty: 0,
      processing: 0,
      failed: 0,
      notProcessed: 0,
      total: 0
    };

    years.forEach(year => {
      quarters.forEach(quarter => {
        (['alislar', 'satislar'] as const).forEach(tableName => {
          if (selectedTable === 'all' || selectedTable === tableName) {
            const data = getQuarterData(year, quarter, tableName);
            switch (data.status) {
              case 'available': stats.available++; break;
              case 'empty': stats.empty++; break;
              case 'processing': stats.processing++; break;
              case 'failed': stats.failed++; break;
              case 'not-processed': stats.notProcessed++; break;
            }
            stats.total++;
          }
        });
      });
    });

    return stats;
  };

  const statistics = getStatistics();
  const completionRate = statistics.total > 0 ? 
    Math.round(((statistics.available + statistics.empty) / statistics.total) * 100) : 0;

  return (
    <TooltipProvider>
      <div className="space-y-6">
        {/* Header with Statistics */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Veri Kullanılabilirlik Zaman Çizelgesi ({startYear}-{endYear})
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant={selectedTable === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedTable('all')}
                >
                  Tümü
                </Button>
                <Button
                  variant={selectedTable === 'alislar' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedTable('alislar')}
                >
                  <Eye className="w-4 h-4 mr-1" />
                  Alışlar
                </Button>
                <Button
                  variant={selectedTable === 'satislar' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedTable('satislar')}
                >
                  <EyeOff className="w-4 h-4 mr-1" />
                  Satışlar
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <div className="text-lg font-bold text-blue-600">{completionRate}%</div>
                <div className="text-xs text-blue-800">Tamamlanma</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg">
                <div className="text-lg font-bold text-green-600">{statistics.available}</div>
                <div className="text-xs text-green-800">Veri Mevcut</div>
              </div>
              <div className="text-center p-3 bg-red-50 rounded-lg">
                <div className="text-lg font-bold text-red-600">{statistics.empty}</div>
                <div className="text-xs text-red-800">Boş</div>
              </div>
              <div className="text-center p-3 bg-yellow-50 rounded-lg">
                <div className="text-lg font-bold text-yellow-600">{statistics.processing}</div>
                <div className="text-xs text-yellow-800">İşleniyor</div>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <div className="text-lg font-bold text-gray-600">{statistics.notProcessed}</div>
                <div className="text-xs text-gray-800">İşlenmedi</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              Çeyreklik Veri Durumu
              {selectedTable !== 'all' && (
                <Badge variant="secondary">
                  {TABLE_DISPLAY_NAMES[selectedTable]}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="w-full whitespace-nowrap">
              <div className="space-y-6 min-w-max pr-4">
                {years.map(year => (
                <div key={year} className="space-y-2">
                  {/* Year Header */}
                  <div className="flex items-center gap-4 mb-3">
                    <span className="text-lg font-semibold text-gray-900 min-w-[60px]">
                      {year}
                    </span>
                    <div className="flex gap-1">
                      {quarters.map(quarter => (
                        <div key={quarter} className="text-center min-w-[40px]">
                          <span className="text-xs text-gray-500">Q{quarter}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quarter Data Rows */}
                  {selectedTable === 'all' ? (
                    // Show both tables
                    (['alislar', 'satislar'] as const).map(tableName => (
                      <div key={`${year}-${tableName}`} className="flex items-center gap-4">
                        <span className="text-sm text-gray-600 min-w-[60px] text-right">
                          {TABLE_DISPLAY_NAMES[tableName]}
                        </span>
                        <div className="flex gap-1">
                          {quarters.map(quarter => {
                            const data = getQuarterData(year, quarter, tableName);
                            const config = STATUS_CONFIG[data.status];
                            const isHovered = hoveredQuarter === `${year}-${quarter}-${tableName}`;
                            const quarterId = `${year}Q${quarter}`;

                            return (
                              <Tooltip key={quarter}>
                                <TooltipTrigger asChild>
                                  <button
                                    className={`
                                      w-8 h-8 rounded-md border-2 border-transparent
                                      ${config.color} ${config.hoverColor}
                                      transition-all duration-200 transform
                                      ${isHovered ? 'scale-110 border-gray-400' : ''}
                                      ${onQuarterClick ? 'cursor-pointer' : 'cursor-default'}
                                    `}
                                    onMouseEnter={() => setHoveredQuarter(`${year}-${quarter}-${tableName}`)}
                                    onMouseLeave={() => setHoveredQuarter(null)}
                                    onClick={() => onQuarterClick?.(year, quarter, tableName)}
                                  />
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-64">
                                  <div className="space-y-2">
                                    <div className="font-medium">
                                      {quarterId} - {TABLE_DISPLAY_NAMES[tableName]}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <config.icon className="w-4 h-4" />
                                      <span>{config.label}</span>
                                    </div>
                                    {data.recordCount !== undefined && (
                                      <div className="text-sm">
                                        Kayıt: {data.recordCount.toLocaleString('tr-TR')}
                                      </div>
                                    )}
                                    {data.lastProcessed && (
                                      <div className="text-sm">
                                        Son işlem: {new Date(data.lastProcessed).toLocaleDateString('tr-TR')}
                                      </div>
                                    )}
                                    {data.responseTime && (
                                      <div className="text-sm">
                                        Yanıt süresi: {data.responseTime}ms
                                      </div>
                                    )}
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  ) : (
                    // Show single table
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-gray-600 min-w-[60px] text-right">
                        {TABLE_DISPLAY_NAMES[selectedTable]}
                      </span>
                      <div className="flex gap-1">
                        {quarters.map(quarter => {
                          const data = getQuarterData(year, quarter, selectedTable);
                          const config = STATUS_CONFIG[data.status];
                          const isHovered = hoveredQuarter === `${year}-${quarter}-${selectedTable}`;
                          const quarterId = `${year}Q${quarter}`;

                          return (
                            <Tooltip key={quarter}>
                              <TooltipTrigger asChild>
                                <button
                                  className={`
                                    w-10 h-10 rounded-md border-2 border-transparent
                                    ${config.color} ${config.hoverColor}
                                    transition-all duration-200 transform
                                    ${isHovered ? 'scale-110 border-gray-400' : ''}
                                    ${onQuarterClick ? 'cursor-pointer' : 'cursor-default'}
                                  `}
                                  onMouseEnter={() => setHoveredQuarter(`${year}-${quarter}-${selectedTable}`)}
                                  onMouseLeave={() => setHoveredQuarter(null)}
                                  onClick={() => onQuarterClick?.(year, quarter, selectedTable)}
                                />
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-64">
                                <div className="space-y-2">
                                  <div className="font-medium">
                                    {quarterId} - {TABLE_DISPLAY_NAMES[selectedTable]}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <config.icon className="w-4 h-4" />
                                    <span>{config.label}</span>
                                  </div>
                                  {data.recordCount !== undefined && (
                                    <div className="text-sm">
                                      Kayıt: {data.recordCount.toLocaleString('tr-TR')}
                                    </div>
                                  )}
                                  {data.lastProcessed && (
                                    <div className="text-sm">
                                      Son işlem: {new Date(data.lastProcessed).toLocaleDateString('tr-TR')}
                                    </div>
                                  )}
                                  {data.responseTime && (
                                    <div className="text-sm">
                                      Yanıt süresi: {data.responseTime}ms
                                    </div>
                                  )}
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
                ))}
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Legend */}
        {showLegend && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Açıklama</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-4">
                {Object.entries(STATUS_CONFIG).map(([status, config]) => (
                  <div key={status} className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded ${config.color.replace('animate-pulse', '')}`} />
                    <span className="text-sm text-gray-700">{config.label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </TooltipProvider>
  );
}