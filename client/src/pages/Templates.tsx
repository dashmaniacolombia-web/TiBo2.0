import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { 
  Plus, 
  Trash2, 
  Eye, 
  Check, 
  Edit, 
  Loader2,
  MessageSquare,
  Sparkles,
  Info
} from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function Templates() {
  const { user, loading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateContent, setNewTemplateContent] = useState("");
  const [preview, setPreview] = useState("");

  const { data: templates, refetch: refetchTemplates } = trpc.templates.getAll.useQuery();
  const { data: variables } = trpc.templates.getVariables.useQuery();
  const { data: activeTemplate } = trpc.templates.getActive.useQuery();
  
  const createMutation = trpc.templates.create.useMutation();
  const updateMutation = trpc.templates.update.useMutation();
  const deleteMutation = trpc.templates.delete.useMutation();
  const setActiveMutation = trpc.templates.setActive.useMutation();
  const previewMutation = trpc.templates.preview.useMutation();
  const initDefaultsMutation = trpc.templates.initializeDefaults.useMutation();

  // Inicializar plantillas por defecto si no existen
  useEffect(() => {
    if (templates && templates.length === 0) {
      initDefaultsMutation.mutate(undefined, {
        onSuccess: () => {
          refetchTemplates();
        },
      });
    }
  }, [templates]);

  // Generar vista previa cuando cambia el contenido
  useEffect(() => {
    if (newTemplateContent) {
      previewMutation.mutate(
        { content: newTemplateContent },
        {
          onSuccess: (data) => {
            setPreview(data.preview);
          },
        }
      );
    } else {
      setPreview("");
    }
  }, [newTemplateContent]);

  const handleCreate = async () => {
    if (!newTemplateName || !newTemplateContent) {
      toast.error("Completa todos los campos");
      return;
    }

    try {
      await createMutation.mutateAsync({
        name: newTemplateName,
        content: newTemplateContent,
      });

      toast.success("Plantilla creada exitosamente");
      setIsCreating(false);
      setNewTemplateName("");
      setNewTemplateContent("");
      refetchTemplates();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al crear plantilla");
    }
  };

  const handleUpdate = async (id: number) => {
    if (!newTemplateName || !newTemplateContent) {
      toast.error("Completa todos los campos");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id,
        name: newTemplateName,
        content: newTemplateContent,
      });

      toast.success("Plantilla actualizada exitosamente");
      setEditingId(null);
      setNewTemplateName("");
      setNewTemplateContent("");
      refetchTemplates();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al actualizar plantilla");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("¿Estás seguro de eliminar esta plantilla?")) return;

    try {
      await deleteMutation.mutateAsync({ id });
      toast.success("Plantilla eliminada");
      refetchTemplates();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al eliminar plantilla");
    }
  };

  const handleSetActive = async (id: number) => {
    try {
      await setActiveMutation.mutateAsync({ id });
      toast.success("Plantilla activada");
      refetchTemplates();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al activar plantilla");
    }
  };

  const startEdit = (template: any) => {
    setEditingId(template.id);
    setNewTemplateName(template.name);
    setNewTemplateContent(template.content);
    setIsCreating(false);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setIsCreating(false);
    setNewTemplateName("");
    setNewTemplateContent("");
  };

  const insertVariable = (varKey: string) => {
    const variable = `{{${varKey}}}`;
    setNewTemplateContent(prev => prev + variable);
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

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b-4 border-primary py-6">
        <div className="container">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl md:text-6xl font-black">PLANTILLAS DE MENSAJES</h1>
              <p className="text-sm text-muted-foreground font-mono mt-2">
                Personaliza los mensajes que se envían por WhatsApp
              </p>
            </div>
            <Button
              onClick={() => setLocation("/")}
              variant="outline"
              className="border-2 border-primary"
            >
              VOLVER
            </Button>
          </div>
        </div>
      </header>

      <div className="brutalist-divider" />

      <main className="container py-12 space-y-8">
        {/* Info Card */}
        <Card className="brutalist-card">
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-primary flex-shrink-0 mt-1" />
              <div>
                <p className="text-sm font-mono">
                  Las plantillas te permiten personalizar el mensaje que se envía con cada factura. 
                  Usa variables como <code className="bg-secondary px-2 py-1">{'{{nombre}}'}</code> para 
                  insertar datos dinámicos. La plantilla marcada como activa será la que se use en los envíos.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Create/Edit Form */}
        {(isCreating || editingId !== null) && (
          <Card className="brutalist-card">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-3">
                <MessageSquare className="w-6 h-6 text-primary" />
                {editingId ? "EDITAR PLANTILLA" : "NUEVA PLANTILLA"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                {/* Editor */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-bold uppercase">Nombre de la Plantilla</Label>
                    <Input
                      value={newTemplateName}
                      onChange={(e) => setNewTemplateName(e.target.value)}
                      placeholder="Ej: Plantilla Formal"
                      className="brutalist-input"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-bold uppercase">Contenido del Mensaje</Label>
                    <Textarea
                      value={newTemplateContent}
                      onChange={(e) => setNewTemplateContent(e.target.value)}
                      placeholder="Escribe tu mensaje aquí..."
                      className="brutalist-input min-h-[200px] font-mono"
                    />
                    <p className="text-xs text-muted-foreground">
                      {newTemplateContent.length}/1000 caracteres
                    </p>
                  </div>

                  {/* Variables */}
                  <div className="space-y-2">
                    <Label className="text-sm font-bold uppercase">Variables Disponibles</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {variables?.map((v) => (
                        <Button
                          key={v.key}
                          onClick={() => insertVariable(v.key)}
                          variant="outline"
                          size="sm"
                          className="border-2 border-muted text-xs justify-start"
                        >
                          <Plus className="w-3 h-3 mr-1" />
                          {v.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={editingId ? () => handleUpdate(editingId) : handleCreate}
                      disabled={createMutation.isPending || updateMutation.isPending}
                      className="brutalist-button flex-1"
                    >
                      {(createMutation.isPending || updateMutation.isPending) ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      ) : (
                        <Check className="w-4 h-4 mr-2" />
                      )}
                      {editingId ? "GUARDAR CAMBIOS" : "CREAR PLANTILLA"}
                    </Button>
                    <Button
                      onClick={cancelEdit}
                      variant="outline"
                      className="border-2 border-muted"
                    >
                      CANCELAR
                    </Button>
                  </div>
                </div>

                {/* Preview */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm font-bold uppercase flex items-center gap-2">
                      <Eye className="w-4 h-4" />
                      Vista Previa
                    </Label>
                    <Card className="bg-secondary border-2 border-primary p-4 min-h-[200px]">
                      <div className="flex items-start gap-3">
                        <Sparkles className="w-5 h-5 text-primary flex-shrink-0 mt-1" />
                        <div className="flex-1">
                          <p className="text-sm font-mono whitespace-pre-wrap">
                            {preview || "La vista previa aparecerá aquí..."}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-bold uppercase">Ejemplo de Variables</Label>
                    <div className="space-y-1 text-xs font-mono">
                      {variables?.map((v) => (
                        <div key={v.key} className="flex justify-between p-2 bg-secondary">
                          <span className="text-muted-foreground">{`{{${v.key}}}`}</span>
                          <span>{v.example}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Create Button */}
        {!isCreating && editingId === null && (
          <div className="flex justify-center">
            <Button
              onClick={() => setIsCreating(true)}
              className="brutalist-button text-xl px-12 py-6"
            >
              <Plus className="w-5 h-5 mr-2" />
              CREAR NUEVA PLANTILLA
            </Button>
          </div>
        )}

        <div className="brutalist-divider" />

        {/* Templates List */}
        <section className="space-y-6">
          <h2 className="text-3xl md:text-5xl font-black">MIS PLANTILLAS</h2>

          <div className="grid gap-4">
            {templates?.map((template) => (
              <Card
                key={template.id}
                className={`brutalist-card ${template.isActive ? 'border-4 border-primary' : ''}`}
              >
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-xl flex items-center gap-3">
                        {template.name}
                        {Boolean(template.isActive) && (
                          <span className="status-badge status-sent text-xs">
                            ACTIVA
                          </span>
                        )}
                        {Boolean(template.isDefault) && (
                          <span className="status-badge bg-blue-500/20 border-blue-500 text-blue-500 text-xs">
                            PREDEFINIDA
                          </span>
                        )}
                      </CardTitle>
                      <CardDescription className="text-muted-foreground font-mono mt-2">
                        {template.content}
                      </CardDescription>
                    </div>

                    <div className="flex gap-2">
                      {!Boolean(template.isActive) && (
                        <Button
                          onClick={() => handleSetActive(template.id)}
                          disabled={setActiveMutation.isPending}
                          variant="outline"
                          size="sm"
                          className="border-2 border-green-500 text-green-500 hover:bg-green-500/20"
                        >
                          <Check className="w-4 h-4 mr-1" />
                          ACTIVAR
                        </Button>
                      )}

                      <Button
                        onClick={() => startEdit(template)}
                        variant="outline"
                        size="sm"
                        className="border-2 border-primary"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>

                      {!Boolean(template.isDefault) && (
                        <Button
                          onClick={() => handleDelete(template.id)}
                          disabled={deleteMutation.isPending || Boolean(template.isActive)}
                          variant="outline"
                          size="sm"
                          className="border-2 border-red-500 text-red-500 hover:bg-red-500/20"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}

            {templates?.length === 0 && (
              <Card className="brutalist-card">
                <CardContent className="p-12 text-center">
                  <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground font-mono">
                    No hay plantillas creadas. Haz clic en "CREAR NUEVA PLANTILLA" para comenzar.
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
            PANEL DE CONTROL DE PLANTILLAS © 2024
          </p>
        </div>
      </footer>
    </div>
  );
}
