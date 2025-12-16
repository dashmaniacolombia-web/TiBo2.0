import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Loader2, RefreshCw, Save, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function RetryConfig() {
  const { user, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [formData, setFormData] = useState({
    maxRetries: 3,
    retryIntervalMinutes: 5,
    notifyOnFailure: true,
    enabled: true,
  });

  const { data: config, isLoading, refetch } = trpc.retry.getConfig.useQuery();
  const updateMutation = trpc.retry.updateConfig.useMutation();

  useEffect(() => {
    if (config) {
      setFormData({
        maxRetries: config.maxRetries,
        retryIntervalMinutes: config.retryIntervalMinutes,
        notifyOnFailure: config.notifyOnFailure,
        enabled: config.enabled,
      });
    }
  }, [config]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await updateMutation.mutateAsync(formData);
      toast.success("Configuración actualizada exitosamente");
      refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al actualizar configuración");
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

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b-4 border-primary py-6">
        <div className="container">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl md:text-6xl font-black">CONFIGURACIÓN DE REINTENTOS</h1>
              <p className="text-sm text-muted-foreground font-mono mt-2">
                Gestiona el comportamiento de reintentos automáticos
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

      <main className="container py-12">
        <Card className="brutalist-card max-w-2xl mx-auto">
          <CardHeader>
            <div className="flex items-center gap-3">
              <Settings2 className="w-8 h-8 text-primary" />
              <div>
                <CardTitle className="text-2xl">PARÁMETROS DE REINTENTOS</CardTitle>
                <CardDescription>
                  Configura cómo se manejan los envíos fallidos
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Sistema Habilitado */}
              <div className="flex items-center justify-between p-4 border-2 border-border rounded">
                <div className="space-y-1">
                  <Label className="text-base font-bold uppercase">Sistema de Reintentos</Label>
                  <p className="text-sm text-muted-foreground font-mono">
                    Habilitar o deshabilitar reintentos automáticos
                  </p>
                </div>
                <Switch
                  checked={formData.enabled}
                  onCheckedChange={(checked) => setFormData({ ...formData, enabled: checked })}
                />
              </div>

              <div className="brutalist-divider" />

              {/* Máximo de Reintentos */}
              <div className="space-y-3">
                <Label className="text-sm font-bold uppercase flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" />
                  Máximo de Reintentos
                </Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={formData.maxRetries}
                  onChange={(e) => setFormData({ ...formData, maxRetries: parseInt(e.target.value) })}
                  className="brutalist-input"
                  disabled={!formData.enabled}
                />
                <p className="text-xs text-muted-foreground font-mono">
                  Número máximo de intentos antes de marcar como fallido definitivo (1-10)
                </p>
              </div>

              {/* Intervalo de Reintentos */}
              <div className="space-y-3">
                <Label className="text-sm font-bold uppercase">Intervalo entre Reintentos (minutos)</Label>
                <Input
                  type="number"
                  min="1"
                  max="60"
                  value={formData.retryIntervalMinutes}
                  onChange={(e) =>
                    setFormData({ ...formData, retryIntervalMinutes: parseInt(e.target.value) })
                  }
                  className="brutalist-input"
                  disabled={!formData.enabled}
                />
                <p className="text-xs text-muted-foreground font-mono">
                  Tiempo de espera entre cada intento de reenvío (1-60 minutos)
                </p>
              </div>

              <div className="brutalist-divider" />

              {/* Notificaciones */}
              <div className="flex items-center justify-between p-4 border-2 border-border rounded">
                <div className="space-y-1">
                  <Label className="text-base font-bold uppercase">Notificar al Agotar Reintentos</Label>
                  <p className="text-sm text-muted-foreground font-mono">
                    Enviar notificación cuando se agoten todos los intentos
                  </p>
                </div>
                <Switch
                  checked={formData.notifyOnFailure}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, notifyOnFailure: checked })
                  }
                  disabled={!formData.enabled}
                />
              </div>

              {/* Resumen de Configuración */}
              <div className="bg-secondary p-6 rounded space-y-2">
                <p className="text-sm font-bold uppercase text-muted-foreground">
                  RESUMEN DE CONFIGURACIÓN
                </p>
                <div className="space-y-1 font-mono text-sm">
                  <p>
                    • Estado:{" "}
                    <span className={formData.enabled ? "text-green-500" : "text-red-500"}>
                      {formData.enabled ? "HABILITADO" : "DESHABILITADO"}
                    </span>
                  </p>
                  {formData.enabled && (
                    <>
                      <p>
                        • Reintentos: <strong>{formData.maxRetries} intentos</strong>
                      </p>
                      <p>
                        • Intervalo: <strong>{formData.retryIntervalMinutes} minutos</strong>
                      </p>
                      <p>
                        • Notificaciones:{" "}
                        <strong>{formData.notifyOnFailure ? "ACTIVADAS" : "DESACTIVADAS"}</strong>
                      </p>
                      <p className="text-muted-foreground mt-2">
                        → Los envíos fallidos se reintentarán automáticamente cada{" "}
                        {formData.retryIntervalMinutes} minutos, hasta {formData.maxRetries} veces.
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Botón Guardar */}
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                className="brutalist-button w-full text-xl py-6"
              >
                {updateMutation.isPending ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : (
                  <Save className="w-5 h-5 mr-2" />
                )}
                GUARDAR CONFIGURACIÓN
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="border-t-4 border-primary py-6 mt-12">
        <div className="container text-center">
          <p className="text-sm text-muted-foreground font-mono">
            CONFIGURACIÓN DE REINTENTOS © 2024
          </p>
        </div>
      </footer>
    </div>
  );
}
