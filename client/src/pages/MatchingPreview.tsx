import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { 
  ArrowLeft,
  Send,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Info,
  FileText,
  User
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function MatchingPreview() {
  const { user, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [localMatchings, setLocalMatchings] = useState<any[]>([]);

  const { data: previewData, isLoading } = trpc.matching.generatePreview.useQuery();

  // Sincronizar matchings locales cuando llegan los datos
  if (previewData && localMatchings.length === 0) {
    setLocalMatchings(previewData.matchings);
  }

  const updateMatchingMutation = trpc.matching.updateMatching.useMutation();
  const startDeliveryMutation = trpc.delivery.startBatchDelivery.useMutation();

  const handleClientChange = async (invoiceId: number, newClientId: string) => {
    const clientId = parseInt(newClientId);
    
    // Actualizar localmente
    setLocalMatchings(prev => 
      prev.map(m => {
        if (m.invoiceId === invoiceId) {
          const newClient = previewData?.clients.find(c => c.id === clientId);
          return {
            ...m,
            matchedClientId: clientId,
            matchedClientName: newClient?.name || '',
            matchedClientPhone: newClient?.phone || '',
            matchedClientEmail: newClient?.email || '',
            confidence: 'high' as const,
            matchReason: 'Asignación manual',
          };
        }
        return m;
      })
    );

    // Actualizar en backend
    try {
      await updateMatchingMutation.mutateAsync({
        invoiceId,
        clientId,
      });
      toast.success("Emparejamiento actualizado");
    } catch (error) {
      toast.error("Error al actualizar emparejamiento");
    }
  };

  const handleConfirmAndSend = async () => {
    if (!confirm("¿Estás seguro de iniciar el envío masivo con estos emparejamientos?")) {
      return;
    }

    try {
      await startDeliveryMutation.mutateAsync({
        useSimulation: true,
      });

      toast.success("Proceso de envío iniciado");
      setLocation("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al iniciar envío");
    }
  };

  const getConfidenceBadge = (confidence: string) => {
    switch (confidence) {
      case 'high':
        return (
          <span className="status-badge status-sent text-xs">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            ALTA
          </span>
        );
      case 'medium':
        return (
          <span className="status-badge bg-yellow-500/20 border-yellow-500 text-yellow-500 text-xs">
            <AlertCircle className="w-3 h-3 mr-1" />
            MEDIA
          </span>
        );
      case 'low':
        return (
          <span className="status-badge status-failed text-xs">
            <AlertTriangle className="w-3 h-3 mr-1" />
            BAJA
          </span>
        );
      default:
        return null;
    }
  };

  if (authLoading || isLoading) {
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

  const stats = previewData?.stats || { total: 0, high: 0, medium: 0, low: 0 };
  const matchings = localMatchings.length > 0 ? localMatchings : (previewData?.matchings || []);
  const clients = previewData?.clients || [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b-4 border-primary py-6">
        <div className="container">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl md:text-6xl font-black">VISTA PREVIA</h1>
              <p className="text-sm text-muted-foreground font-mono mt-2">
                Revisa y ajusta los emparejamientos antes del envío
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
        {/* Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="brutalist-card">
            <CardContent className="p-6">
              <div className="text-center">
                <p className="text-4xl font-black text-primary">{stats.total}</p>
                <p className="text-sm text-muted-foreground font-mono mt-2">TOTAL</p>
              </div>
            </CardContent>
          </Card>

          <Card className="brutalist-card">
            <CardContent className="p-6">
              <div className="text-center">
                <p className="text-4xl font-black text-green-500">{stats.high}</p>
                <p className="text-sm text-muted-foreground font-mono mt-2">CONFIANZA ALTA</p>
              </div>
            </CardContent>
          </Card>

          <Card className="brutalist-card">
            <CardContent className="p-6">
              <div className="text-center">
                <p className="text-4xl font-black text-yellow-500">{stats.medium}</p>
                <p className="text-sm text-muted-foreground font-mono mt-2">CONFIANZA MEDIA</p>
              </div>
            </CardContent>
          </Card>

          <Card className="brutalist-card">
            <CardContent className="p-6">
              <div className="text-center">
                <p className="text-4xl font-black text-red-500">{stats.low}</p>
                <p className="text-sm text-muted-foreground font-mono mt-2">CONFIANZA BAJA</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Info Card */}
        <Card className="brutalist-card">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-primary flex-shrink-0 mt-1" />
              <div>
                <p className="text-sm font-mono">
                  Revisa cuidadosamente los emparejamientos con <strong>confianza baja o media</strong>. 
                  Puedes cambiar el cliente asignado usando el selector en cada fila. 
                  Una vez confirmado, se iniciará el envío masivo por WhatsApp.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="brutalist-divider" />

        {/* Matching Table */}
        <section className="space-y-6">
          <h2 className="text-3xl md:text-5xl font-black">EMPAREJAMIENTOS</h2>

          <div className="space-y-4">
            {matchings.map((matching) => (
              <Card
                key={matching.invoiceId}
                className={`brutalist-card ${
                  matching.confidence === 'low' ? 'border-red-500 border-2' : ''
                }`}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-3">
                      {/* Factura Info */}
                      <div className="flex items-start gap-3">
                        <FileText className="w-5 h-5 text-primary flex-shrink-0 mt-1" />
                        <div className="flex-1">
                          <CardTitle className="text-xl flex items-center gap-3 flex-wrap">
                            Factura {matching.invoiceNumber}
                            {getConfidenceBadge(matching.confidence)}
                          </CardTitle>
                          <CardDescription className="text-muted-foreground font-mono mt-1">
                            {matching.invoiceFileName}
                          </CardDescription>
                          <p className="text-xs text-muted-foreground font-mono mt-2">
                            {matching.matchReason}
                          </p>
                        </div>
                      </div>

                      {/* Cliente Selector */}
                      <div className="flex items-start gap-3">
                        <User className="w-5 h-5 text-primary flex-shrink-0 mt-1" />
                        <div className="flex-1 space-y-2">
                          <Label className="text-sm font-bold uppercase">Cliente Asignado</Label>
                          <Select
                            value={matching.matchedClientId?.toString() || ""}
                            onValueChange={(value) => handleClientChange(matching.invoiceId, value)}
                          >
                            <SelectTrigger className="brutalist-input">
                              <SelectValue placeholder="Seleccionar cliente" />
                            </SelectTrigger>
                            <SelectContent>
                              {clients.map((client) => (
                                <SelectItem key={client.id} value={client.id.toString()}>
                                  {client.name} - {client.phone}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          {matching.matchedClientId && (
                            <div className="text-xs font-mono space-y-1 bg-secondary p-3 rounded">
                              <p><strong>Nombre:</strong> {matching.matchedClientName}</p>
                              <p><strong>Teléfono:</strong> {matching.matchedClientPhone}</p>
                              {matching.matchedClientEmail && (
                                <p><strong>Email:</strong> {matching.matchedClientEmail}</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Extracted Data */}
                      {matching.extractedData && Object.keys(matching.extractedData).length > 0 && (
                        <details className="text-xs font-mono">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            Ver datos extraídos del PDF
                          </summary>
                          <div className="mt-2 bg-secondary p-3 rounded space-y-1">
                            {matching.extractedData.clientName && (
                              <p><strong>Cliente en PDF:</strong> {matching.extractedData.clientName}</p>
                            )}
                            {matching.extractedData.amount && (
                              <p><strong>Monto:</strong> {matching.extractedData.amount}</p>
                            )}
                            {matching.extractedData.date && (
                              <p><strong>Fecha:</strong> {matching.extractedData.date}</p>
                            )}
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}

            {matchings.length === 0 && (
              <Card className="brutalist-card">
                <CardContent className="p-12 text-center">
                  <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground font-mono">
                    No hay emparejamientos para mostrar. Asegúrate de haber cargado archivos Excel y PDFs.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </section>

        {/* Confirm Button */}
        {matchings.length > 0 && (
          <div className="flex justify-center pt-8">
            <Button
              onClick={handleConfirmAndSend}
              disabled={startDeliveryMutation.isPending}
              className="brutalist-button text-xl px-12 py-6"
            >
              {startDeliveryMutation.isPending ? (
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
              ) : (
                <Send className="w-5 h-5 mr-2" />
              )}
              CONFIRMAR Y ENVIAR
            </Button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t-4 border-primary py-6 mt-12">
        <div className="container text-center">
          <p className="text-sm text-muted-foreground font-mono">
            VISTA PREVIA DE EMPAREJAMIENTO © 2024
          </p>
        </div>
      </footer>
    </div>
  );
}
