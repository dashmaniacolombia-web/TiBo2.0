import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, BarChart3, TrendingUp, Clock, Users, RefreshCw, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export default function Analytics() {
  const { user, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();

  const { data: stats, isLoading: statsLoading } = trpc.analytics.getStats.useQuery();
  const { data: trends, isLoading: trendsLoading } = trpc.analytics.getTrends.useQuery({ days: 7 });
  const { data: hourly, isLoading: hourlyLoading } = trpc.analytics.getHourlyDistribution.useQuery();
  const { data: topClients, isLoading: clientsLoading } = trpc.analytics.getTopClients.useQuery({ limit: 10 });
  const { data: retryPerf, isLoading: retryLoading } = trpc.analytics.getRetryPerformance.useQuery();

  if (authLoading || statsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    setLocation("/");
    return null;
  }

  const statusData = stats
    ? [
        { name: "Enviados", value: stats.sent, color: "#22c55e" },
        { name: "Fallidos", value: stats.failed, color: "#ef4444" },
        { name: "Reintentando", value: stats.retrying, color: "#eab308" },
        { name: "Pendientes", value: stats.pending, color: "#6b7280" },
      ]
    : [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b-4 border-primary py-6">
        <div className="container">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl md:text-6xl font-black">DASHBOARD DE ANALÍTICAS</h1>
              <p className="text-sm text-muted-foreground font-mono mt-2">
                Métricas y tendencias del sistema de envíos
              </p>
            </div>
            <Button
              onClick={() => setLocation("/")}
              variant="outline"
              className="border-2 border-primary"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              VOLVER
            </Button>
          </div>
        </div>
      </header>

      <div className="brutalist-divider" />

      <main className="container py-12 space-y-8">
        {/* KPIs Principales */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="brutalist-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase text-muted-foreground flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Total Envíos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-black">{stats?.total || 0}</div>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                Envíos procesados
              </p>
            </CardContent>
          </Card>

          <Card className="brutalist-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase text-muted-foreground flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Tasa de Éxito
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-black text-green-500">
                {stats?.successRate || 0}%
              </div>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                {stats?.sent || 0} enviados exitosamente
              </p>
            </CardContent>
          </Card>

          <Card className="brutalist-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase text-muted-foreground flex items-center gap-2">
                <RefreshCw className="w-4 h-4" />
                Reintentos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-black text-yellow-500">
                {stats?.withRetries || 0}
              </div>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                Promedio: {stats?.avgRetries || 0} intentos
              </p>
            </CardContent>
          </Card>

          <Card className="brutalist-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold uppercase text-muted-foreground flex items-center gap-2">
                <Users className="w-4 h-4" />
                Clientes Activos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-black">{topClients?.length || 0}</div>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                Con facturas enviadas
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="brutalist-divider" />

        {/* Gráficos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tendencias de Envíos */}
          <Card className="brutalist-card">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                TENDENCIAS DE ENVÍOS (7 DÍAS)
              </CardTitle>
              <CardDescription>Evolución diaria de envíos exitosos y fallidos</CardDescription>
            </CardHeader>
            <CardContent>
              {trendsLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={trends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="date" stroke="#888" />
                    <YAxis stroke="#888" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#000",
                        border: "2px solid #ef4444",
                        borderRadius: "0",
                      }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="sent" stroke="#22c55e" strokeWidth={3} name="Enviados" />
                    <Line type="monotone" dataKey="failed" stroke="#ef4444" strokeWidth={3} name="Fallidos" />
                    <Line type="monotone" dataKey="total" stroke="#3b82f6" strokeWidth={2} name="Total" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Distribución de Estados */}
          <Card className="brutalist-card">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                DISTRIBUCIÓN DE ESTADOS
              </CardTitle>
              <CardDescription>Proporción de envíos por estado actual</CardDescription>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => `${entry.name}: ${entry.value}`}
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#000",
                        border: "2px solid #ef4444",
                        borderRadius: "0",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Distribución Horaria */}
          <Card className="brutalist-card">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Clock className="w-5 h-5" />
                DISTRIBUCIÓN HORARIA
              </CardTitle>
              <CardDescription>Volumen de envíos por hora del día</CardDescription>
            </CardHeader>
            <CardContent>
              {hourlyLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={hourly || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="hour" stroke="#888" />
                    <YAxis stroke="#888" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#000",
                        border: "2px solid #ef4444",
                        borderRadius: "0",
                      }}
                    />
                    <Bar dataKey="count" fill="#ef4444" name="Envíos" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          {/* Top Clientes */}
          <Card className="brutalist-card">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Users className="w-5 h-5" />
                TOP 10 CLIENTES
              </CardTitle>
              <CardDescription>Clientes con más facturas enviadas</CardDescription>
            </CardHeader>
            <CardContent>
              {clientsLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={topClients || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis type="number" stroke="#888" />
                    <YAxis dataKey="clientName" type="category" stroke="#888" width={100} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#000",
                        border: "2px solid #ef4444",
                        borderRadius: "0",
                      }}
                    />
                    <Bar dataKey="invoiceCount" fill="#3b82f6" name="Facturas" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Rendimiento de Reintentos */}
        {retryPerf && retryPerf.totalRetried > 0 && (
          <>
            <div className="brutalist-divider" />
            <Card className="brutalist-card">
              <CardHeader>
                <CardTitle className="text-xl flex items-center gap-2">
                  <RefreshCw className="w-5 h-5" />
                  RENDIMIENTO DEL SISTEMA DE REINTENTOS
                </CardTitle>
                <CardDescription>
                  Efectividad de los reintentos automáticos
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center p-6 border-2 border-border rounded">
                    <div className="text-4xl font-black">{retryPerf.totalRetried}</div>
                    <p className="text-sm text-muted-foreground font-mono mt-2">
                      Total Reintentados
                    </p>
                  </div>
                  <div className="text-center p-6 border-2 border-green-500 rounded">
                    <div className="text-4xl font-black text-green-500">
                      {retryPerf.successAfterRetry}
                    </div>
                    <p className="text-sm text-muted-foreground font-mono mt-2">
                      Exitosos Después de Reintento
                    </p>
                  </div>
                  <div className="text-center p-6 border-2 border-border rounded">
                    <div className="text-4xl font-black text-green-500">
                      {retryPerf.retrySuccessRate}%
                    </div>
                    <p className="text-sm text-muted-foreground font-mono mt-2">
                      Tasa de Éxito en Reintentos
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t-4 border-primary py-6 mt-12">
        <div className="container text-center">
          <p className="text-sm text-muted-foreground font-mono">
            DASHBOARD DE ANALÍTICAS © 2024
          </p>
        </div>
      </footer>
    </div>
  );
}
