# TODO - Sistema de Gestión y Entrega de Facturas por WhatsApp

## Backend - Base de Datos
- [x] Crear tabla de clientes con información de Excel (nombre, teléfono, email)
- [x] Crear tabla de facturas con metadatos y referencia a S3
- [x] Crear tabla de envíos con timestamps, estado y resultados
- [x] Crear tabla de logs de actividad para auditoría

## Backend - Procesamiento
- [x] Implementar parser de archivos Excel con validación de columnas
- [x] Implementar extractor de información de PDFs
- [x] Implementar algoritmo de emparejamiento cliente-factura
- [x] Implementar carga de PDFs a S3 y generación de URLs públicas
- [x] Implementar integración con WhatsApp Business API
- [x] Implementar cola de envíos con manejo de errores
- [x] Implementar sistema de notificación al propietario al completar proceso

## Backend - API tRPC
- [x] Crear procedimiento para cargar y procesar archivo Excel
- [x] Crear procedimiento para cargar y procesar archivos PDF
- [x] Crear procedimiento para iniciar proceso de envío masivo
- [x] Crear procedimiento para obtener estado de envíos en tiempo real
- [x] Crear procedimiento para obtener estadísticas de entregas
- [x] Crear procedimiento para obtener historial de actividad

## Frontend - Diseño Brutalista
- [x] Configurar tema oscuro con fondo negro sólido
- [x] Implementar tipografía sans-serif condensada de gran tamaño
- [x] Crear línea divisoria roja horizontal característica
- [x] Establecer layout centrado y minimalista

## Frontend - Funcionalidades
- [x] Implementar campo de carga para archivo Excel con validación
- [x] Implementar campo de carga para múltiples archivos PDF con validación
- [x] Crear monitor de eventos en tiempo real con estados (pendiente, enviado, fallido)
- [x] Implementar panel de estadísticas con entregas exitosas y fallidas
- [x] Crear registro de actividad detallado con timestamps
- [x] Implementar botón de inicio de proceso con confirmación
- [x] Mostrar mensajes de error y validación de forma clara

## Testing
- [x] Escribir tests para procesamiento de Excel
- [x] Escribir tests para extracción de información de PDFs
- [x] Escribir tests para emparejamiento de datos
- [x] Escribir tests para carga a S3
- [x] Escribir tests para integración con WhatsApp API

## Documentación
- [x] Documentar configuración de WhatsApp Business API
- [x] Documentar formato esperado del archivo Excel
- [x] Documentar patrón de nomenclatura de archivos PDF
- [x] Crear guía de uso del sistema

## Panel de Control de Plantillas
- [x] Crear tabla de plantillas de mensajes en base de datos
- [x] Implementar CRUD de plantillas en backend
- [x] Crear sistema de variables dinámicas (nombre, factura, etc.)
- [x] Desarrollar editor de plantillas con vista previa
- [x] Implementar selector de plantilla activa
- [x] Integrar plantillas en flujo de envío de WhatsApp
- [x] Agregar plantillas predefinidas por defecto
- [x] Crear tests para sistema de plantillas

## Vista Previa de Emparejamiento
- [x] Crear endpoint para generar vista previa de emparejamientos
- [x] Implementar algoritmo de validación de emparejamientos
- [x] Desarrollar tabla interactiva con datos de facturas y clientes
- [x] Implementar selector de cliente para reasignación manual
- [x] Agregar indicadores visuales de confianza de emparejamiento
- [x] Crear flujo de confirmación antes del envío
- [x] Implementar aplicación de cambios manuales
- [x] Agregar tests para sistema de emparejamiento

## Programación de Envíos
- [x] Crear tabla de lotes programados en base de datos
- [x] Implementar sistema de cron jobs para ejecución automática
- [x] Desarrollar backend para crear y gestionar lotes programados
- [x] Implementar validación de fechas y horas futuras
- [x] Crear interfaz de calendario para seleccionar fecha/hora
- [x] Desarrollar panel de gestión de lotes programados
- [x] Implementar cancelación y eliminación de lotes programados
- [x] Agregar notificaciones de ejecución de lotes
- [x] Crear tests para sistema de programación

## Sistema de Reintentos Automáticos
- [x] Extender tabla de deliveries con campos de reintentos
- [x] Crear tabla de configuración de reintentos
- [x] Implementar lógica de reintentos automáticos en backend
- [x] Crear cron job para procesar reintentos pendientes
- [x] Implementar notificaciones al agotar reintentos
- [x] Crear interfaz de configuración de reintentos
- [x] Mostrar contador de intentos en monitor de eventos
- [x] Agregar indicadores visuales de reintentos en progreso
- [x] Crear tests para sistema de reintentos

## Dashboard de Analíticas
- [x] Crear endpoints para obtener métricas agregadas
- [x] Implementar cálculo de tendencias de envíos por período
- [x] Implementar cálculo de tasas de éxito vs fallos
- [x] Implementar distribución horaria y por día de la semana
- [x] Implementar métricas de rendimiento de reintentos
- [x] Implementar ranking de clientes con más facturas
- [x] Crear gráfico de líneas para tendencias temporales
- [x] Crear gráfico de barras para comparativas
- [x] Crear gráfico circular para distribución de estados
- [x] Crear tarjetas de KPIs principales
- [x] Implementar filtros por rango de fechas
- [x] Agregar exportación de reportes

## Segmentación de Clientes
- [x] Crear tabla de segmentos en base de datos
- [x] Implementar sistema de filtros dinámicos (nombre, email, facturas enviadas, etc.)
- [x] Desarrollar lógica de evaluación de segmentos
- [x] Crear endpoints CRUD para segmentos
- [x] Implementar vista previa de clientes en segmento
- [x] Crear interfaz de creación de segmentos con constructor de filtros
- [x] Desarrollar panel de gestión de segmentos guardados
- [x] Integrar segmentos en flujo de envío masivo
- [x] Agregar opción de envío a segmento específico
- [x] Crear tests para sistema de segmentación
