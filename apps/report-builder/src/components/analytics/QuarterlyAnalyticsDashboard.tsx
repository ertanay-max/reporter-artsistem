'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  Calendar, 
  Database, 
  Clock,
  AlertTriangle,
  CheckCircle,
  Activity,
  Zap,
  Target,
  PieChart,
  LineChart
} from 'lucide-react';

interface QuarterlyAnalyticsProps {
  quarterlyProgress: {
    completedQuarters: number;
    totalQuarters: number;
    emptyQuarters: Array<{
      year: number;
      quarter: number;
      tableName: string;
      recordCount: number;
    }>;
    failedQuarters: Array<{
      year: number;
      quarter: number;
      tableName: string;
      error: string;
    }>;
    processingSpeed: number;
    averageResponseTime: number;
    status: string;
  };
  standardSyncSummary?: {
    totalTables: number;
    successfulTables: number;
    failedTables: number;
    averageSyncDuration: number;
  };
}

export function QuarterlyAnalyticsDashboard({ 
  quarterlyProgress, 
  standardSyncSummary 
}: QuarterlyAnalyticsProps) {
  const [selectedAnalysis, setSelectedAnalysis] = useState<'overview' | 'trends' | 'performance' | 'issues'>('overview');

  // Calculate analytics data
  const analytics = useMemo(() => {
    const completionRate = (quarterlyProgress.completedQuarters / quarterlyProgress.totalQuarters) * 100;
    
    // Year-wise breakdown
    const yearStats = new Map<number, {
      completed: number;
      empty: number;
      failed: number;
      total: number;
    }>();

    // Process empty quarters
    quarterlyProgress.emptyQuarters.forEach(q => {
      if (!yearStats.has(q.year)) {
        yearStats.set(q.year, { completed: 0, empty: 0, failed: 0, total: 0 });
      }
      yearStats.get(q.year)!.empty++;
      yearStats.get(q.year)!.total++;
    });

    // Process failed quarters
    quarterlyProgress.failedQuarters.forEach(q => {
      if (!yearStats.has(q.year)) {
        yearStats.set(q.year, { completed: 0, empty: 0, failed: 0, total: 0 });
      }
      yearStats.get(q.year)!.failed++;
      yearStats.get(q.year)!.total++;
    });

    // Calculate completed quarters (total - empty - failed)
    const totalExpectedQuarters = (2024 - 2007 + 1) * 4 * 2; // years * quarters * tables
    const processedQuarters = quarterlyProgress.emptyQuarters.length + quarterlyProgress.failedQuarters.length;
    const successfulQuarters = quarterlyProgress.completedQuarters - processedQuarters;

    // Table performance comparison
    const tableStats = {
      satislar: {
        empty: quarterlyProgress.emptyQuarters.filter(q => q.tableName === 'satislar').length,
        failed: quarterlyProgress.failedQuarters.filter(q => q.tableName === 'satislar').length,
      },
      alislar: {
        empty: quarterlyProgress.emptyQuarters.filter(q => q.tableName === 'alislar').length,
        failed: quarterlyProgress.failedQuarters.filter(q => q.tableName === 'alislar').length,
      }
    };

    // Performance metrics
    const avgEmptyRecords = quarterlyProgress.emptyQuarters.length > 0 
      ? quarterlyProgress.emptyQuarters.reduce((sum, q) => sum + q.recordCount, 0) / quarterlyProgress.emptyQuarters.length
      : 0;

    return {
      completionRate,
      yearStats: Array.from(yearStats.entries()).sort((a, b) => a[0] - b[0]),
      tableStats,
      successfulQuarters,
      avgEmptyRecords,
      totalExpectedQuarters,
      processedQuarters
    };
  }, [quarterlyProgress]);

  // Performance grade calculation
  const getPerformanceGrade = () => {
    if (analytics.completionRate >= 95) return { grade: 'A+', color: 'text-primary', bg: 'bg-primary/10' };
    if (analytics.completionRate >= 90) return { grade: 'A', color: 'text-primary', bg: 'bg-primary/10' };
    if (analytics.completionRate >= 80) return { grade: 'B', color: 'text-accent-foreground', bg: 'bg-accent' };
    if (analytics.completionRate >= 70) return { grade: 'C', color: 'text-accent-foreground', bg: 'bg-accent' };
    return { grade: 'D', color: 'text-destructive', bg: 'bg-destructive/10' };
  };

  const performanceGrade = getPerformanceGrade();

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">{Math.round(analytics.completionRate)}%</div>
              <div className="text-sm text-muted-foreground">Tamamlanma Oranı</div>
            </div>
            <Badge className={`${performanceGrade.bg} ${performanceGrade.color}`}>
              {performanceGrade.grade}
            </Badge>
          </div>
          <Progress value={analytics.completionRate} className="mt-2" />
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">{quarterlyProgress.processingSpeed.toFixed(1)}</div>
              <div className="text-sm text-muted-foreground">Çeyrek/Dakika</div>
            </div>
            <Zap className="h-8 w-8 text-accent-foreground" />
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            İşlem Hızı
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">{quarterlyProgress.averageResponseTime}ms</div>
              <div className="text-sm text-muted-foreground">Ortalama Yanıt</div>
            </div>
            <Clock className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            API Performansı
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">{quarterlyProgress.emptyQuarters.length}</div>
              <div className="text-sm text-muted-foreground">Boş Çeyrek</div>
            </div>
            <AlertTriangle className="h-8 w-8 text-destructive" />
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Veri Eksikleri
          </div>
        </Card>
      </div>

      {/* Analysis Tabs */}
      <Tabs value={selectedAnalysis} onValueChange={(value) => setSelectedAnalysis(value as typeof selectedAnalysis)}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <PieChart className="w-4 h-4" />
            Genel Bakış
          </TabsTrigger>
          <TabsTrigger value="trends" className="flex items-center gap-2">
            <LineChart className="w-4 h-4" />
            Eğilimler
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2">
            <Target className="w-4 h-4" />
            Performans
          </TabsTrigger>
          <TabsTrigger value="issues" className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Sorunlar
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Progress Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5" />
                  İlerleme Özeti
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Başarılı Çeyrekler</span>
                    <span className="font-medium text-primary">{analytics.successfulQuarters}</span>
                  </div>
                  <Progress value={(analytics.successfulQuarters / analytics.totalExpectedQuarters) * 100} className="h-2" />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Boş Çeyrekler</span>
                    <span className="font-medium text-destructive">{quarterlyProgress.emptyQuarters.length}</span>
                  </div>
                  <Progress value={(quarterlyProgress.emptyQuarters.length / analytics.totalExpectedQuarters) * 100} className="h-2" />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Başarısız Çeyrekler</span>
                    <span className="font-medium text-destructive">{quarterlyProgress.failedQuarters.length}</span>
                  </div>
                  <Progress value={(quarterlyProgress.failedQuarters.length / analytics.totalExpectedQuarters) * 100} className="h-2" />
                </div>
              </CardContent>
            </Card>

            {/* Table Comparison */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5" />
                  Tablo Karşılaştırması
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <div className="font-medium">Satışlar</div>
                      <div className="text-sm text-muted-foreground">
                        Boş: {analytics.tableStats.satislar.empty} | 
                        Hatalı: {analytics.tableStats.satislar.failed}
                      </div>
                    </div>
                    <Badge variant={analytics.tableStats.satislar.empty > analytics.tableStats.alislar.empty ? "destructive" : "default"}>
                      {analytics.tableStats.satislar.empty + analytics.tableStats.satislar.failed} sorun
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <div className="font-medium">Alışlar</div>
                      <div className="text-sm text-muted-foreground">
                        Boş: {analytics.tableStats.alislar.empty} | 
                        Hatalı: {analytics.tableStats.alislar.failed}
                      </div>
                    </div>
                    <Badge variant={analytics.tableStats.alislar.empty > analytics.tableStats.satislar.empty ? "destructive" : "default"}>
                      {analytics.tableStats.alislar.empty + analytics.tableStats.alislar.failed} sorun
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Standard Sync Integration */}
          {standardSyncSummary && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  Genel Sistem Performansı
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-3 bg-primary/5 rounded-lg">
                    <div className="text-lg font-bold text-primary">{standardSyncSummary.successfulTables}</div>
                    <div className="text-xs text-primary">Standart Tablolar</div>
                  </div>
                  <div className="text-center p-3 bg-primary/5 rounded-lg">
                    <div className="text-lg font-bold text-primary">{analytics.successfulQuarters}</div>
                    <div className="text-xs text-primary">Çeyreklik Veriler</div>
                  </div>
                  <div className="text-center p-3 bg-accent rounded-lg">
                    <div className="text-lg font-bold text-accent-foreground">{standardSyncSummary.averageSyncDuration}s</div>
                    <div className="text-xs text-accent-foreground">Standart Sync</div>
                  </div>
                  <div className="text-center p-3 bg-accent rounded-lg">
                    <div className="text-lg font-bold text-accent-foreground">{quarterlyProgress.averageResponseTime}ms</div>
                    <div className="text-xs text-accent-foreground">Çeyreklik API</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Trends Tab */}
        <TabsContent value="trends" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Yıllık Eğilimler
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64">
                <div className="space-y-2">
                  {analytics.yearStats.map(([year, stats]) => (
                    <div key={year} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <span className="font-medium min-w-[60px]">{year}</span>
                        <div className="flex gap-2">
                          {stats.empty > 0 && (
                            <Badge variant="destructive" className="text-xs">
                              {stats.empty} boş
                            </Badge>
                          )}
                          {stats.failed > 0 && (
                            <Badge variant="destructive" className="text-xs">
                              {stats.failed} hatalı
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {stats.total === 0 ? (
                          <CheckCircle className="w-5 h-5 text-primary" />
                        ) : (
                          <AlertTriangle className="w-5 h-5 text-destructive" />
                        )}
                        <span className="text-sm text-muted-foreground">
                          {stats.total} sorun
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="w-5 h-5" />
                  İşlem Performansı
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>İşlem Hızı</span>
                    <span className="font-medium">{quarterlyProgress.processingSpeed.toFixed(2)} çeyrek/dk</span>
                  </div>
                  <Progress value={Math.min((quarterlyProgress.processingSpeed / 10) * 100, 100)} />
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>API Yanıt Süresi</span>
                    <span className="font-medium">{quarterlyProgress.averageResponseTime}ms</span>
                  </div>
                  <Progress value={Math.max(100 - (quarterlyProgress.averageResponseTime / 10), 0)} />
                </div>
                
                <div className="pt-2 border-t">
                  <div className="text-sm text-muted-foreground">
                    <div>Tahmini Tamamlanma: ~{Math.round((quarterlyProgress.totalQuarters - quarterlyProgress.completedQuarters) / quarterlyProgress.processingSpeed)} dakika</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-5 h-5" />
                  Kalite Metrikleri
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Veri Bütünlüğü</span>
                    <Badge className={performanceGrade.bg + ' ' + performanceGrade.color}>
                      {performanceGrade.grade}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Hata Oranı</span>
                    <span className="text-sm font-medium">
                      {((quarterlyProgress.failedQuarters.length / analytics.totalExpectedQuarters) * 100).toFixed(1)}%
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Boş Veri Oranı</span>
                    <span className="text-sm font-medium">
                      {((quarterlyProgress.emptyQuarters.length / analytics.totalExpectedQuarters) * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Issues Tab */}
        <TabsContent value="issues" className="space-y-6">
          {quarterlyProgress.failedQuarters.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  Başarısız İşlemler ({quarterlyProgress.failedQuarters.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-48">
                  <div className="space-y-2">
                    {quarterlyProgress.failedQuarters.slice(0, 10).map((failed, index) => (
                      <div key={index} className="p-3 border border-destructive/20 rounded-lg bg-destructive/5">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium">{failed.year}Q{failed.quarter} - {failed.tableName}</span>
                          <Badge variant="destructive" className="text-xs">Hata</Badge>
                        </div>
                        <div className="text-sm text-destructive/80">{failed.error}</div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {quarterlyProgress.emptyQuarters.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-muted-foreground" />
                  Boş Veri Setleri ({quarterlyProgress.emptyQuarters.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-48">
                  <div className="space-y-2">
                    {quarterlyProgress.emptyQuarters.slice(0, 15).map((empty, index) => (
                      <div key={index} className="p-3 border rounded-lg bg-muted/20">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{empty.year}Q{empty.quarter} - {empty.tableName}</span>
                          <div className="text-sm text-muted-foreground">
                            {empty.recordCount} kayıt
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}