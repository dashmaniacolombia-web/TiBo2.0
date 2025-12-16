import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Plus, Trash2, Edit, Users, Eye, Loader2, Filter } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

interface SegmentFilters {
  nameContains?: string;
  emailContains?: string;
  emailDomain?: string;
  minInvoices?: number;
  maxInvoices?: number;
  hasSuccessfulDeliveries?: boolean;
  hasFailedDeliveries?: boolean;
}

export default function Segments() {
  const { user, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [filters, setFilters] = useState<SegmentFilters>({});

  const utils = trpc.useUtils();

  const { data: segments, isLoading: segmentsLoading } = trpc.segments.getAll.useQuery();
  const { data: previewClients, isLoading: previewLoading } = trpc.segments.preview.useQuery(
    { filters },
    { enabled: showPreview }
  );

  const createMutation = trpc.segments.create.useMutation({
    onSuccess: () => {
      toast.success("Segmento creado exitosamente");
      utils.segments.getAll.invalidate();
      resetForm();
    },
    onError: (error) => {
      toast.error(`Error al crear segmento: ${error.message}`);
    },
  });

  const updateMutation = trpc.segments.update.useMutation({
    onSuccess: () => {
      toast.success("Segmento actualizado exitosamente");
      utils.segments.getAll.invalidate();
      resetForm();
    },
    onError: (error) => {
      toast.error(`Error al actualizar segmento: ${error.message}`);
    },
  });

  const deleteMutation = trpc.segments.delete.useMutation({
    onSuccess: () => {
      toast.success("Segmento eliminado exitosamente");
      utils.segments.getAll.invalidate();
    },
    onError: (error) => {
      toast.error(`Error al eliminar segmento: ${error.message}`);
    },
  });

  const resetForm = () => {
    setName("");
    setDescription("");
    setFilters({});
    setShowCreateForm(false);
    setEditingId(null);
    setShowPreview(false);
  };

  const handleCreate = () => {
    if (!name.trim()) {
      toast.error("El nombre del segmento es requerido");
      return;
    }

    createMutation.mutate({ name, description, filters });
  };

  const handleUpdate = () => {
    if (!editingId) return;

    updateMutation.mutate({
      id: editingId,
      name,
      description,
      filters,
    });
  };

  const handleEdit = (segment: any) => {
    setEditingId(segment.id);
    setName(segment.name);
    setDescription(segment.description || "");
    setFilters(JSON.parse(segment.filters));
    setShowCreateForm(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("¿Estás seguro de eliminar este segmento?")) {
      deleteMutation.mutate({ id });
    }
  };

  const togglePreview = () => {
    setShowPreview(!showPreview);
  };

  if (authLoading || segmentsLoading) {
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
              <h1 className="text-4xl md:text-6xl font-black">SEGMENTOS DE CLIENTES</h1>
              <p className="text-sm text-muted-foreground font-mono mt-2">
                Crea y gestiona segmentos personalizados para envíos dirigidos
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
        {/* Botón Crear Nuevo */}
        {!showCreateForm && (
          <Button
            onClick={() => setShowCreateForm(true)}
            className="w-full md:w-auto"
            size="lg"
          >
            <Plus className="w-5 h-5 mr-2" />
            CREAR NUEVO SEGMENTO
          </Button>
        )}

        {/* Formulario de Creación/Edición */}
        {showCreateForm && (
          <Card className="brutalist-card">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2">
                <Filter className="w-6 h-6" />
                {editingId ? "EDITAR SEGMENTO" : "NUEVO SEGMENTO"}
              </CardTitle>
              <CardDescription>
                Define los criterios de filtrado para agrupar clientes
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Información Básica */}
              <div className="space-y-4">
                <div>
                  <Label htmlFor="name" className="text-sm font-bold uppercase">
                    Nombre del Segmento *
                  </Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej: Clientes VIP, Morosos, etc."
                    className="mt-2"
                  />
                </div>

                <div>
                  <Label htmlFor="description" className="text-sm font-bold uppercase">
                    Descripción (Opcional)
                  </Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe el propósito de este segmento..."
                    className="mt-2"
                    rows={3}
                  />
                </div>
              </div>

              <div className="brutalist-divider" />

              {/* Filtros */}
              <div className="space-y-4">
                <h3 className="text-lg font-black uppercase">CRITERIOS DE FILTRADO</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="nameContains" className="text-sm font-bold uppercase">
                      Nombre Contiene
                    </Label>
                    <Input
                      id="nameContains"
                      value={filters.nameContains || ""}
                      onChange={(e) =>
                        setFilters({ ...filters, nameContains: e.target.value || undefined })
                      }
                      placeholder="Texto a buscar en nombre"
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label htmlFor="emailContains" className="text-sm font-bold uppercase">
                      Email Contiene
                    </Label>
                    <Input
                      id="emailContains"
                      value={filters.emailContains || ""}
                      onChange={(e) =>
                        setFilters({ ...filters, emailContains: e.target.value || undefined })
                      }
                      placeholder="Texto a buscar en email"
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label htmlFor="emailDomain" className="text-sm font-bold uppercase">
                      Dominio de Email
                    </Label>
                    <Input
                      id="emailDomain"
                      value={filters.emailDomain || ""}
                      onChange={(e) =>
                        setFilters({ ...filters, emailDomain: e.target.value || undefined })
                      }
                      placeholder="Ej: gmail.com"
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label htmlFor="minInvoices" className="text-sm font-bold uppercase">
                      Mínimo de Facturas
                    </Label>
                    <Input
                      id="minInvoices"
                      type="number"
                      value={filters.minInvoices || ""}
                      onChange={(e) =>
                        setFilters({
                          ...filters,
                          minInvoices: e.target.value ? parseInt(e.target.value) : undefined,
                        })
                      }
                      placeholder="0"
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label htmlFor="maxInvoices" className="text-sm font-bold uppercase">
                      Máximo de Facturas
                    </Label>
                    <Input
                      id="maxInvoices"
                      type="number"
                      value={filters.maxInvoices || ""}
                      onChange={(e) =>
                        setFilters({
                          ...filters,
                          maxInvoices: e.target.value ? parseInt(e.target.value) : undefined,
                        })
                      }
                      placeholder="999"
                      className="mt-2"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="hasSuccessful"
                      checked={filters.hasSuccessfulDeliveries === true}
                      onChange={(e) =>
                        setFilters({
                          ...filters,
                          hasSuccessfulDeliveries: e.target.checked ? true : undefined,
                        })
                      }
                      className="w-4 h-4"
                    />
                    <Label htmlFor="hasSuccessful" className="text-sm font-mono cursor-pointer">
                      Solo clientes con envíos exitosos
                    </Label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="hasFailed"
                      checked={filters.hasFailedDeliveries === true}
                      onChange={(e) =>
                        setFilters({
                          ...filters,
                          hasFailedDeliveries: e.target.checked ? true : undefined,
                        })
                      }
                      className="w-4 h-4"
                    />
                    <Label htmlFor="hasFailed" className="text-sm font-mono cursor-pointer">
                      Solo clientes con envíos fallidos
                    </Label>
                  </div>
                </div>
              </div>

              <div className="brutalist-divider" />

              {/* Vista Previa */}
              <div>
                <Button
                  onClick={togglePreview}
                  variant="outline"
                  className="w-full border-2 border-primary"
                >
                  <Eye className="w-4 h-4 mr-2" />
                  {showPreview ? "OCULTAR VISTA PREVIA" : "VER VISTA PREVIA"}
                </Button>

                {showPreview && (
                  <div className="mt-4 p-4 border-2 border-border rounded">
                    {previewLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 animate-spin" />
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-bold uppercase mb-4">
                          Clientes que coinciden: {previewClients?.length || 0}
                        </p>
                        {previewClients && previewClients.length > 0 ? (
                          <div className="space-y-2 max-h-64 overflow-y-auto">
                            {previewClients.slice(0, 10).map((client: any) => (
                              <div
                                key={client.id}
                                className="p-2 border border-border rounded font-mono text-sm"
                              >
                                <div className="font-bold">{client.name}</div>
                                <div className="text-muted-foreground text-xs">
                                  {client.email} | {client.phone}
                                </div>
                              </div>
                            ))}
                            {previewClients.length > 10 && (
                              <p className="text-xs text-muted-foreground text-center pt-2">
                                ... y {previewClients.length - 10} más
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            No hay clientes que coincidan con estos filtros
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Botones de Acción */}
              <div className="flex gap-4">
                <Button
                  onClick={editingId ? handleUpdate : handleCreate}
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1"
                  size="lg"
                >
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  {editingId ? "ACTUALIZAR SEGMENTO" : "CREAR SEGMENTO"}
                </Button>
                <Button
                  onClick={resetForm}
                  variant="outline"
                  className="border-2 border-primary"
                  size="lg"
                >
                  CANCELAR
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="brutalist-divider" />

        {/* Lista de Segmentos */}
        <div className="space-y-4">
          <h2 className="text-2xl font-black uppercase">SEGMENTOS GUARDADOS</h2>

          {segments && segments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {segments.map((segment) => (
                <Card key={segment.id} className="brutalist-card">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      {segment.name}
                    </CardTitle>
                    {segment.description && (
                      <CardDescription className="text-xs">
                        {segment.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-center p-4 border-2 border-primary rounded">
                      <div className="text-3xl font-black">{segment.clientCount}</div>
                      <p className="text-xs text-muted-foreground font-mono mt-1">
                        Clientes en este segmento
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleEdit(segment)}
                        variant="outline"
                        className="flex-1 border-2 border-border"
                        size="sm"
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Editar
                      </Button>
                      <Button
                        onClick={() => handleDelete(segment.id)}
                        variant="outline"
                        className="flex-1 border-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
                        size="sm"
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Eliminar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="brutalist-card">
              <CardContent className="py-12 text-center">
                <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-lg font-bold text-muted-foreground">
                  No hay segmentos creados
                </p>
                <p className="text-sm text-muted-foreground font-mono mt-2">
                  Crea tu primer segmento para organizar tus envíos
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t-4 border-primary py-6 mt-12">
        <div className="container text-center">
          <p className="text-sm text-muted-foreground font-mono">
            SEGMENTACIÓN DE CLIENTES © 2024
          </p>
        </div>
      </footer>
    </div>
  );
}
