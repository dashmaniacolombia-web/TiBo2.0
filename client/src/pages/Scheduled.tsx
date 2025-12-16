import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Loader2,
  Plus,
  Trash2,
  XCircle,
  CheckCircle2,
  AlertCircle,
  PlayCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function Scheduled() {
  const { user, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    scheduledDate: "",
    scheduledTime: "",
  });

  const { data: batches, refetch } = trpc.scheduled.getAll.useQuery(undefined, {
    refetchInterval: 5000,
  });

  const createMutation = trpc.scheduled.create.useMutation();
  const cancelMutation = trpc.scheduled.cancel.useMutation();
  const deleteMutation = trpc.scheduled.delete.useMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.scheduledDate || !formData.scheduledTime) {
      toast.error("Completa todos los campos requeridos");
      return;
    }

    try {
      const scheduledDateTime = new Date(`${formData.scheduledDate}T${formData.scheduledTime}`);

      await createMutation.mutateAsync({
        name: formData.name,
        description: formData.description || undefined,
        scheduledDate: scheduledDateTime,
        useSimulation: true,
      });

      toast.success("Lote programado creado exitosamente");
      setFormData({ name: "", description: "", scheduledDate: "", scheduledTime: "" });
      setShowForm(false);
      refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al crear lote programado");
    }
  };

  const handleCancel = async (id: number, name: string) => {
    if (!confirm(`¿Cancelar el lote "${name}"?`)) return;

    try {
      await cancelMutation.mutateAsync({ id });
      toast.success("Lote cancelado");
      refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al cancelar");
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`¿Eliminar permanentemente el lote "${name}"?`)) return;

    try {
      await deleteMutation.mutateAsync({ id });
      toast.success("Lote eliminado");
      refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al eliminar");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="status-badge bg-blue-500/20 border-blue-500 text-blue-500 text-xs">
            <Clock className="w-3 h-3 mr-1" />
            PENDIENTE
          </span>
        );
      case 'processing':
        return (
          <span className="status-badge bg-yellow-500/20 border-yellow-500 text-yellow-500 text-xs">
            <PlayCircle className="w-3 h-3 mr-1" />
            PROCESANDO
          </span>
        );
      case 'completed':
        return (
          <span className="status-badge status-sent text-xs">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            COMPLETADO
          </span>
        );
      case 'failed':
        return (
          <span className="status-badge status-failed text-xs">
            <AlertCircle className="w-3 h-3 mr-1" />
            FALLIDO
          </span>
        );
      case 'cancelled':
        return (
          <span className="status-badge bg-gray-500/20 border-gray-500 text-gray-500 text-xs">
            <XCircle className="w-3 h-3 mr-1" />
            CANCELADO
          </span>
        );
      default:
        return null;
    }
  };

  if (authLoading) {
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

  const now = new Date();
  const minDateTime = new Date(now.getTime() + 60000); // Mínimo 1 minuto en el futuro
  const minDate = minDateTime.toISOString().split('T')[0];
  const minTime = minDateTime.toTimeString().slice(0, 5);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b-4 border-primary py-6">
        <div className="container">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl md:text-6xl font-black">ENVÍOS PROGRAMADOS</h1>
              <p className="text-sm text-muted-foreground font-mono mt-2">
                Programa envíos automáticos de facturas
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
        {/* Create Button */}
        {!showForm && (
          <div className="flex justify-center">
            <Button
              onClick={() => setShowForm(true)}
              className="brutalist-button text-xl px-12 py-6"
            >
              <Plus className="w-5 h-5 mr-2" />
              PROGRAMAR NUEVO ENVÍO
            </Button>
          </div>
        )}

        {/* Create Form */}
        {showForm && (
          <Card className="brutalist-card">
            <CardHeader>
              <CardTitle className="text-2xl">NUEVO LOTE PROGRAMADO</CardTitle>
              <CardDescription>Configura los detalles del envío programado</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <Label className="text-sm font-bold uppercase">Nombre del Lote *</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ej: Facturas Diciembre 2024"
                    className="brutalist-input"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-bold uppercase">Descripción (Opcional)</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Descripción adicional del lote..."
                    className="brutalist-input min-h-[100px]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-sm font-bold uppercase flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Fecha *
                    </Label>
                    <Input
                      type="date"
                      value={formData.scheduledDate}
                      onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                      min={minDate}
                      className="brutalist-input"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-bold uppercase flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Hora *
                    </Label>
                    <Input
                      type="time"
                      value={formData.scheduledTime}
                      onChange={(e) => setFormData({ ...formData, scheduledTime: e.target.value })}
                      className="brutalist-input"
                      required
                    />
                  </div>
                </div>

                <div className="bg-secondary p-4 rounded">
                  <p className="text-xs font-mono text-muted-foreground">
                    <strong>Nota:</strong> El envío se ejecutará automáticamente en la fecha y hora programada.
                    Asegúrate de haber cargado los archivos Excel y PDFs antes de la ejecución.
                  </p>
                </div>

                <div className="flex gap-4">
                  <Button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="brutalist-button flex-1"
                  >
                    {createMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : (
                      <Plus className="w-4 h-4 mr-2" />
                    )}
                    CREAR LOTE
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setFormData({ name: "", description: "", scheduledDate: "", scheduledTime: "" });
                    }}
                    variant="outline"
                    className="border-2 border-primary"
                  >
                    CANCELAR
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="brutalist-divider" />

        {/* Batches List */}
        <section className="space-y-6">
          <h2 className="text-3xl md:text-5xl font-black">LOTES PROGRAMADOS</h2>

          <div className="space-y-4">
            {batches && batches.length > 0 ? (
              batches.map((batch) => (
                <Card key={batch.id} className="brutalist-card">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 flex-wrap mb-2">
                          <CardTitle className="text-xl">{batch.name}</CardTitle>
                          {getStatusBadge(batch.status)}
                        </div>
                        {batch.description && (
                          <CardDescription className="mt-2">{batch.description}</CardDescription>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {batch.status === 'pending' && (
                          <Button
                            onClick={() => handleCancel(batch.id, batch.name)}
                            variant="outline"
                            size="sm"
                            className="border-2 border-yellow-500 text-yellow-500"
                            disabled={cancelMutation.isPending}
                          >
                            <XCircle className="w-4 h-4 mr-1" />
                            CANCELAR
                          </Button>
                        )}
                        {(batch.status === 'completed' || batch.status === 'failed' || batch.status === 'cancelled') && (
                          <Button
                            onClick={() => handleDelete(batch.id, batch.name)}
                            variant="outline"
                            size="sm"
                            className="border-2 border-red-500 text-red-500"
                            disabled={deleteMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            ELIMINAR
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm font-mono">
                      <div>
                        <p className="text-muted-foreground">Programado para:</p>
                        <p className="font-bold">
                          {new Date(batch.scheduledDate).toLocaleString('es-ES', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </p>
                      </div>
                      {batch.executedAt && (
                        <div>
                          <p className="text-muted-foreground">Ejecutado:</p>
                          <p className="font-bold">
                            {new Date(batch.executedAt).toLocaleString('es-ES', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </p>
                        </div>
                      )}
                      {batch.status === 'completed' && (
                        <>
                          <div>
                            <p className="text-muted-foreground">Exitosos:</p>
                            <p className="font-bold text-green-500">{batch.successCount}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Fallidos:</p>
                            <p className="font-bold text-red-500">{batch.failedCount}</p>
                          </div>
                        </>
                      )}
                      {batch.status === 'failed' && batch.errorMessage && (
                        <div className="col-span-full">
                          <p className="text-muted-foreground">Error:</p>
                          <p className="font-bold text-red-500">{batch.errorMessage}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="brutalist-card">
                <CardContent className="p-12 text-center">
                  <Calendar className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground font-mono">
                    No hay lotes programados. Crea uno nuevo para comenzar.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t-4 border-primary py-6 mt-12">
        <div className="container text-center">
          <p className="text-sm text-muted-foreground font-mono">
            ENVÍOS PROGRAMADOS © 2024
          </p>
        </div>
      </footer>
    </div>
  );
}
