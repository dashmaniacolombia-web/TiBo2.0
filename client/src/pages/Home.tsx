import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { Upload, Send, Loader2, FileSpreadsheet, FileText, Activity, AlertCircle, CheckCircle2, XCircle, Settings, Eye, Calendar, RefreshCw, BarChart3, Users } from "lucide-react";
import { useState, useRef } from "react";
import { toast } from "sonner";
import { getLoginUrl } from "@/const";

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [selectedSegment, setSelectedSegment] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStarted, setProcessStarted] = useState(false);

  const excelInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const uploadExcelMutation = trpc.upload.processExcel.useMutation();
  const uploadPDFsMutation = trpc.upload.processPDFs.useMutation();
  const startDeliveryMutation = trpc.delivery.startBatchDelivery.useMutation();
  
  const { data: statistics, refetch: refetchStats } = trpc.delivery.getStatistics.useQuery(undefined, {
    enabled: processStarted,
    refetchInterval: processStarted ? 2000 : false,
  });

  const { data: deliveries, refetch: refetchDeliveries } = trpc.delivery.getDeliveryStatus.useQuery(undefined, {
    enabled: processStarted,
    refetchInterval: processStarted ? 2000 : false,
  });

  const { data: activityLogs, refetch: refetchLogs } = trpc.data.getActivityLogs.useQuery(
    { limit: 50 },
    {
      enabled: processStarted,
      refetchInterval: processStarted ? 3000 : false,
    }
  );

  const handleExcelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.name.match(/\.(xlsx|xls)$/i)) {
        toast.error("Por favor selecciona un archivo Excel válido (.xlsx o .xls)");
        return;
      }
      setExcelFile(file);
      toast.success(`Archivo Excel cargado: ${file.name}`);
    }
  };

  const handlePDFChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const pdfFiles = files.filter(f => f.name.match(/\.pdf$/i));
    
    if (pdfFiles.length !== files.length) {
      toast.error("Solo se permiten archivos PDF");
      return;
    }

    setPdfFiles(pdfFiles);
    toast.success(`${pdfFiles.length} archivos PDF cargados`);
  };

  const handleStartProcess = async () => {
    if (!excelFile) {
      toast.error("Debes cargar un archivo Excel con los clientes");
      return;
    }

    if (pdfFiles.length === 0) {
      toast.error("Debes cargar al menos un archivo PDF");
      return;
    }

    setIsProcessing(true);
    setProcessStarted(true);

    try {
      // Paso 1: Procesar Excel
      toast.info("Procesando archivo Excel...");
      const excelBuffer = await excelFile.arrayBuffer();
      const excelBase64 = Buffer.from(excelBuffer).toString('base64');

      const excelResult = await uploadExcelMutation.mutateAsync({
        fileData: excelBase64,
        fileName: excelFile.name,
      });

      if (!excelResult.success) {
        throw new Error("Error al procesar Excel");
      }

      toast.success(`${excelResult.clientsCount} clientes importados`);

      // Paso 2: Procesar PDFs
      toast.info(`Procesando ${pdfFiles.length} archivos PDF...`);
      
      const pdfData = await Promise.all(
        pdfFiles.map(async (file) => {
          const buffer = await file.arrayBuffer();
          return {
            fileData: Buffer.from(buffer).toString('base64'),
            fileName: file.name,
          };
        })
      );

      const pdfResult = await uploadPDFsMutation.mutateAsync({
        files: pdfData,
      });

      toast.success(`${pdfResult.successful} facturas procesadas`);
      if (pdfResult.failed > 0) {
        toast.warning(`${pdfResult.failed} facturas fallaron`);
      }

      // Paso 3: Iniciar envío masivo
      toast.info("Iniciando envío masivo por WhatsApp...");
      
      const deliveryResult = await startDeliveryMutation.mutateAsync({
        useSimulation: true, // Usar simulación por defecto
      });

      toast.success(
        `Proceso completado: ${deliveryResult.successful} exitosos, ${deliveryResult.failed} fallidos`
      );

      // Refrescar datos
      refetchStats();
      refetchDeliveries();
      refetchLogs();

    } catch (error) {
      console.error("Error en el proceso:", error);
      toast.error(error instanceof Error ? error.message : "Error en el proceso de envío");
    } finally {
      setIsProcessing(false);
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
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background text-foreground p-4">
        <div className="text-center space-y-8 max-w-2xl">
          <h1 className="text-6xl md:text-8xl font-black">FACTURA</h1>
          <div className="brutalist-divider my-8" />
          <h2 className="text-3xl md:text-5xl font-black">WHATSAPP</h2>
          <p className="text-lg text-muted-foreground font-mono">
            Sistema de gestión y entrega automatizada de facturas
          </p>
          <Button
            onClick={() => window.location.href = getLoginUrl()}
            className="brutalist-button text-xl px-12 py-6 mt-8"
          >
            INICIAR SESIÓN
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b-4 border-primary py-6">
        <div className="container">
          <div className="flex items-center justify-between">
            <h1 className="text-4xl md:text-6xl font-black">FACTURA WHATSAPP</h1>
            <div className="flex items-center gap-4">
              <Button
                onClick={() => window.location.href = '/segments'}
                variant="outline"
                className="border-2 border-primary"
              >
                <Users className="w-4 h-4 mr-2" />
                SEGMENTOS
              </Button>
              <Button
                onClick={() => window.location.href = '/analytics'}
                variant="outline"
                className="border-2 border-primary"
              >
                <BarChart3 className="w-4 h-4 mr-2" />
                ANALÍTICAS
              </Button>
              <Button
                onClick={() => window.location.href = '/retry-config'}
                variant="outline"
                className="border-2 border-primary"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                REINTENTOS
              </Button>
              <Button
                onClick={() => window.location.href = '/scheduled'}
                variant="outline"
                className="border-2 border-primary"
              >
                <Calendar className="w-4 h-4 mr-2" />
                PROGRAMAR
              </Button>
              <Button
                onClick={() => window.location.href = '/templates'}
                variant="outline"
                className="border-2 border-primary"
              >
                <Settings className="w-4 h-4 mr-2" />
                PLANTILLAS
              </Button>
              <div className="text-right">
                <p className="text-sm text-muted-foreground font-mono">{user.name}</p>
                <p className="text-xs text-muted-foreground font-mono">{user.email}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="brutalist-divider" />

      <main className="container py-12 space-y-8">
        {/* Selector de Segmento */}
        <Card className="brutalist-card">
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <Users className="w-5 h-5" />
              ENVÍO A SEGMENTO ESPECÍFICO (OPCIONAL)
            </CardTitle>
            <CardDescription>
              Selecciona un segmento para enviar facturas solo a esos clientes
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label htmlFor="segment" className="text-sm font-bold uppercase">
                Segmento de Clientes
              </Label>
              <select
                id="segment"
                value={selectedSegment || ""}
                onChange={(e) => setSelectedSegment(e.target.value ? parseInt(e.target.value) : null)}
                className="w-full p-2 border-2 border-border rounded bg-background text-foreground"
              >
                <option value="">Todos los clientes (sin filtro)</option>
              </select>
              {selectedSegment && (
                <p className="text-xs text-muted-foreground font-mono mt-2">
                  Solo se enviarán facturas a los clientes de este segmento
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Upload Section */}
        <section className="space-y-6">
          <h2 className="text-3xl md:text-5xl font-black">CARGA DE ARCHIVOS</h2>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Excel Upload */}
            <Card className="brutalist-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-2xl">
                  <FileSpreadsheet className="w-8 h-8 text-primary" />
                  BASE DE DATOS EXCEL
                </CardTitle>
                <CardDescription className="text-muted-foreground font-mono">
                  Archivo con columnas: nombre, teléfono, email
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="excel-upload" className="text-sm font-bold uppercase">
                    Seleccionar archivo Excel
                  </Label>
                  <Input
                    id="excel-upload"
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleExcelChange}
                    className="brutalist-input cursor-pointer"
                    disabled={isProcessing}
                  />
                </div>
                {excelFile && (
                  <div className="flex items-center gap-2 p-3 bg-secondary border-2 border-primary">
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                    <span className="text-sm font-mono">{excelFile.name}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* PDF Upload */}
            <Card className="brutalist-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-3 text-2xl">
                  <FileText className="w-8 h-8 text-primary" />
                  FACTURAS PDF
                </CardTitle>
                <CardDescription className="text-muted-foreground font-mono">
                  Archivos con patrón: factura_12345.pdf
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="pdf-upload" className="text-sm font-bold uppercase">
                    Seleccionar archivos PDF
                  </Label>
                  <Input
                    id="pdf-upload"
                    ref={pdfInputRef}
                    type="file"
                    accept=".pdf"
                    multiple
                    onChange={handlePDFChange}
                    className="brutalist-input cursor-pointer"
                    disabled={isProcessing}
                  />
                </div>
                {pdfFiles.length > 0 && (
                  <div className="flex items-center gap-2 p-3 bg-secondary border-2 border-primary">
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                    <span className="text-sm font-mono">{pdfFiles.length} archivos seleccionados</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </section>

        <div className="brutalist-divider" />

        {/* Start Process Button */}
        <section className="flex justify-center py-8">
          <Button
            onClick={() => window.location.href = '/matching'}
            disabled={!excelFile || pdfFiles.length === 0 || isProcessing}
            className="brutalist-button text-2xl px-16 py-8"
          >
            <Eye className="w-6 h-6 mr-3" />
            REVISAR EMPAREJAMIENTOS
          </Button>
        </section>

        {/* Statistics */}
        {processStarted && statistics && (
          <>
            <div className="brutalist-divider" />
            
            <section className="space-y-6">
              <h2 className="text-3xl md:text-5xl font-black">ESTADÍSTICAS</h2>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="brutalist-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-muted-foreground">TOTAL</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-black">{statistics.total}</p>
                  </CardContent>
                </Card>

                <Card className="brutalist-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-yellow-500">PENDIENTES</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-black text-yellow-500">{statistics.pending}</p>
                  </CardContent>
                </Card>

                <Card className="brutalist-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-green-500">EXITOSOS</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-black text-green-500">{statistics.sent}</p>
                  </CardContent>
                </Card>

                <Card className="brutalist-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm text-red-500">FALLIDOS</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-4xl font-black text-red-500">{statistics.failed}</p>
                  </CardContent>
                </Card>
              </div>
            </section>
          </>
        )}

        {/* Activity Monitor */}
        {processStarted && activityLogs && activityLogs.length > 0 && (
          <>
            <div className="brutalist-divider" />
            
            <section className="space-y-6">
              <h2 className="text-3xl md:text-5xl font-black flex items-center gap-3">
                <Activity className="w-10 h-10" />
                MONITOR DE EVENTOS
              </h2>

              <Card className="brutalist-card">
                <CardContent className="p-6">
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {activityLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-start gap-3 p-3 bg-secondary border-l-4 border-primary"
                      >
                        {log.status === 'success' && <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />}
                        {log.status === 'error' && <XCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />}
                        {log.status === 'info' && <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />}
                        
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm uppercase">{log.action}</p>
                          {log.details && (
                            <p className="text-xs text-muted-foreground font-mono mt-1">{log.details}</p>
                          )}
                          <p className="text-xs text-muted-foreground font-mono mt-1">
                            {new Date(log.timestamp).toLocaleString('es-ES')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t-4 border-primary py-6 mt-12">
        <div className="container text-center">
          <p className="text-sm text-muted-foreground font-mono">
            SISTEMA DE GESTIÓN Y ENTREGA DE FACTURAS © 2024
          </p>
        </div>
      </footer>
    </div>
  );
}
