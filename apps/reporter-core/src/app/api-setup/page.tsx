"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"

interface ApiConfig {
  baseUrl: string
  username: string
  password: string
  database: string
  timeout: string
}

interface ConnectionStatus {
  status: "disconnected" | "connecting" | "connected" | "error"
  message: string
  lastChecked?: Date
}

export default function ApiSetupPage() {
  const [config, setConfig] = useState<ApiConfig>({
    baseUrl: "",
    username: "",
    password: "",
    database: "",
    timeout: "30"
  })

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    status: "disconnected",
    message: "API bağlantısı test edilmedi"
  })

  const [isLoading, setIsLoading] = useState(false)

  const handleInputChange = (field: keyof ApiConfig, value: string) => {
    setConfig(prev => ({ ...prev, [field]: value }))
  }

  const testConnection = async () => {
    setIsLoading(true)
    setConnectionStatus({ status: "connecting", message: "API bağlantısı test ediliyor..." })

    try {
      // Simulate API test - replace with actual API call
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      if (config.baseUrl && config.username && config.password) {
        setConnectionStatus({
          status: "connected",
          message: "API bağlantısı başarılı!",
          lastChecked: new Date()
        })
      } else {
        setConnectionStatus({
          status: "error",
          message: "Lütfen tüm gerekli alanları doldurun"
        })
      }
    } catch (error) {
      setConnectionStatus({
        status: "error",
        message: "API bağlantısı başarısız. Lütfen ayarları kontrol edin."
      })
    } finally {
      setIsLoading(false)
    }
  }

  const saveConfiguration = async () => {
    setIsLoading(true)
    try {
      // Simulate saving configuration
      await new Promise(resolve => setTimeout(resolve, 1000))
      alert("Yapılandırma başarıyla kaydedildi!")
    } catch (error) {
      alert("Yapılandırma kaydedilemedi!")
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusBadge = () => {
    switch (connectionStatus.status) {
      case "connected":
        return <Badge variant="default">Bağlı</Badge>
      case "connecting":
        return <Badge variant="secondary">Bağlanıyor...</Badge>
      case "error":
        return <Badge variant="destructive">Hata</Badge>
      default:
        return <Badge variant="outline">Bağlantısız</Badge>
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">API Bağlantı Ayarları</h1>
        <p className="text-muted-foreground mt-2">
          iSoft ERP sisteminize bağlanmak için API ayarlarını yapılandırın
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Configuration Form */}
        <Card>
          <CardHeader>
            <CardTitle>API Yapılandırması</CardTitle>
            <CardDescription>
              ERP sisteminizin API bilgilerini girin
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">API URL</label>
              <Input
                placeholder="https://api.example.com"
                value={config.baseUrl}
                onChange={(e) => handleInputChange("baseUrl", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Kullanıcı Adı</label>
              <Input
                placeholder="API kullanıcı adı"
                value={config.username}
                onChange={(e) => handleInputChange("username", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Şifre</label>
              <Input
                type="password"
                placeholder="API şifresi"
                value={config.password}
                onChange={(e) => handleInputChange("password", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Veritabanı</label>
              <Input
                placeholder="Veritabanı adı"
                value={config.database}
                onChange={(e) => handleInputChange("database", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Timeout (saniye)</label>
              <Input
                type="number"
                placeholder="30"
                value={config.timeout}
                onChange={(e) => handleInputChange("timeout", e.target.value)}
              />
            </div>

            <div className="flex gap-2 pt-4">
              <Button 
                onClick={testConnection} 
                disabled={isLoading}
                variant="outline"
                className="flex-1"
              >
                {isLoading && connectionStatus.status === "connecting" ? "Test Ediliyor..." : "Bağlantıyı Test Et"}
              </Button>
              <Button 
                onClick={saveConfiguration} 
                disabled={isLoading || connectionStatus.status !== "connected"}
                className="flex-1"
              >
                {isLoading ? "Kaydediliyor..." : "Ayarları Kaydet"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Connection Status */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Bağlantı Durumu
              {getStatusBadge()}
            </CardTitle>
            <CardDescription>
              API bağlantısının mevcut durumu
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant={connectionStatus.status === "error" ? "destructive" : "default"}>
              <AlertTitle>
                {connectionStatus.status === "connected" ? "Başarılı" : 
                 connectionStatus.status === "error" ? "Hata" :
                 connectionStatus.status === "connecting" ? "Bağlanıyor" : "Beklemede"}
              </AlertTitle>
              <AlertDescription>
                {connectionStatus.message}
                {connectionStatus.lastChecked && (
                  <div className="mt-2 text-xs text-muted-foreground">
                    Son kontrol: {connectionStatus.lastChecked.toLocaleString("tr-TR")}
                  </div>
                )}
              </AlertDescription>
            </Alert>

            {connectionStatus.status === "connected" && (
              <div className="space-y-3">
                <h4 className="font-medium">API Endpoint Bilgileri</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Satış Verileri:</span>
                    <Badge variant="outline">/api/sales</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Alım Verileri:</span>
                    <Badge variant="outline">/api/purchases</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Stok Verileri:</span>
                    <Badge variant="outline">/api/inventory</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Stok Kartı:</span>
                    <Badge variant="outline">/api/stock-master</Badge>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}