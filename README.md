# Sistema de Gestión y Entrega de Facturas por WhatsApp

Sistema automatizado para enviar facturas PDF a clientes mediante WhatsApp Business API, con procesamiento inteligente de documentos, emparejamiento automático y monitoreo en tiempo real.

---

## Características Principales

### Procesamiento Automatizado
- **Importación de clientes** desde archivos Excel con validación de datos
- **Procesamiento de PDFs** con extracción automática de información
- **Emparejamiento inteligente** entre facturas y clientes
- **Almacenamiento en S3** para acceso permanente a documentos

### Integración WhatsApp
- **WhatsApp Business API** para envío profesional de mensajes
- **Modo de simulación** incluido para pruebas sin consumir cuota
- **Cola de envíos** con manejo automático de errores
- **Notificaciones al propietario** al completar procesos

### Monitoreo y Reportes
- **Monitor de eventos en tiempo real** con actualización automática
- **Panel de estadísticas** con métricas de entregas
- **Registro de actividad detallado** con timestamps
- **Historial completo** almacenado en base de datos

### Diseño Brutalista Industrial
- **Estética minimalista** con fondo negro sólido
- **Tipografía condensada** de alto impacto
- **Línea divisoria roja** característica
- **Interfaz centrada** y funcional

---

## Formato de Archivos

### Archivo Excel de Clientes

El archivo Excel debe contener las siguientes columnas (los nombres son flexibles, el sistema los detecta automáticamente):

| Columna | Nombres Aceptados | Obligatorio | Formato |
|---------|-------------------|-------------|---------|
| Nombre | `Nombre`, `Name`, `Cliente`, `Client` | Sí | Texto libre |
| Teléfono | `Teléfono`, `Phone`, `Celular`, `Móvil` | Sí | +[código país][número] |
| Email | `Email`, `Correo`, `E-mail` | No | formato@ejemplo.com |

**Ejemplo de archivo Excel válido:**

| Nombre de Cliente | Número de Teléfono | Email |
|-------------------|-------------------|-------|
| Juan Pérez | +521234567890 | juan@example.com |
| María García | +52 (098) 765-4321 | maria@example.com |
| Carlos López | +52-555-1234 | |

**Notas importantes:**
- El sistema limpia automáticamente espacios, guiones y paréntesis de los números
- Los números deben tener entre 8 y 15 dígitos
- El email es opcional pero se validará si está presente

### Archivos PDF de Facturas

Los archivos PDF deben seguir el patrón de nomenclatura:

```
factura_[número].pdf
```

**Ejemplos válidos:**
- `factura_12345.pdf`
- `factura-67890.pdf`
- `FACTURA_99999.pdf`
- `12345.pdf` (el sistema extraerá el número)

El sistema también intenta extraer información del contenido del PDF:
- Número de factura
- Nombre del cliente
- Monto total
- Fecha de emisión

Esta información se utiliza para mejorar el emparejamiento con los clientes del Excel.

---

## Guía de Uso

### 1. Iniciar Sesión

Accede al sistema y autentícate con tu cuenta de Manus.

### 2. Cargar Base de Datos de Clientes

1. Haz clic en **"Seleccionar archivo Excel"**
2. Elige tu archivo Excel con la información de clientes
3. El sistema validará automáticamente el formato
4. Verás un mensaje de confirmación con el número de clientes importados

### 3. Cargar Facturas PDF

1. Haz clic en **"Seleccionar archivos PDF"**
2. Selecciona uno o múltiples archivos PDF (puedes seleccionar todos a la vez)
3. El sistema validará cada archivo
4. Verás un mensaje con el número de archivos cargados

### 4. Iniciar Proceso de Envío

1. Haz clic en el botón **"INICIAR PROCESO"**
2. El sistema ejecutará automáticamente:
   - Procesamiento del archivo Excel
   - Procesamiento de los PDFs
   - Carga de archivos a S3
   - Emparejamiento de facturas con clientes
   - Envío por WhatsApp (simulado o real)
3. Observa el progreso en tiempo real en el monitor de eventos

### 5. Revisar Resultados

Una vez completado el proceso, podrás ver:

- **Estadísticas generales**: Total, pendientes, exitosos, fallidos
- **Monitor de eventos**: Registro detallado de cada acción
- **Panel de actividad**: Historial completo con timestamps

---

## Configuración de WhatsApp Business API

Por defecto, el sistema funciona en **modo de simulación** que no envía mensajes reales. Para activar WhatsApp Business API real, consulta la guía detallada en:

📄 **[WHATSAPP_CONFIG.md](./WHATSAPP_CONFIG.md)**

---

## Arquitectura Técnica

### Stack Tecnológico

- **Frontend**: React 19 + TypeScript + Tailwind CSS 4
- **Backend**: Express 4 + tRPC 11
- **Base de Datos**: MySQL/TiDB (Drizzle ORM)
- **Almacenamiento**: AWS S3
- **Autenticación**: Manus OAuth

### Estructura de Base de Datos

El sistema utiliza las siguientes tablas:

| Tabla | Propósito |
|-------|-----------|
| `clients` | Información de clientes importada desde Excel |
| `invoices` | Metadatos de facturas y referencias a S3 |
| `deliveries` | Registro de envíos con estado y resultados |
| `activity_logs` | Historial de actividad del sistema |
| `batch_processes` | Información de procesos de envío masivo |

### Flujo de Procesamiento

```
1. Usuario carga Excel → Validación → Importación a DB
2. Usuario carga PDFs → Validación → Extracción de datos → Carga a S3 → Importación a DB
3. Usuario inicia proceso → Emparejamiento → Cola de envíos → WhatsApp API → Actualización de estado
4. Sistema notifica al propietario → Proceso completado
```

---

## Testing

El sistema incluye tests automatizados para:

- ✅ Procesamiento de archivos Excel
- ✅ Extracción de información de PDFs
- ✅ Validación de formatos de datos
- ✅ Limpieza de números de teléfono
- ✅ Autenticación y autorización

Ejecutar tests:

```bash
pnpm test
```

---

## Limitaciones Conocidas

1. **Emparejamiento automático**: El sistema intenta emparejar facturas con clientes por nombre, pero si no encuentra coincidencia, asigna al primer cliente de la lista. Se recomienda verificar los emparejamientos en el monitor.

2. **Modo de simulación**: Por defecto, el sistema NO envía mensajes reales por WhatsApp. Debes configurar WhatsApp Business API manualmente.

3. **Tamaño de archivos**: Los archivos PDF muy grandes (>100MB) pueden fallar al cargarse a S3 o enviarse por WhatsApp.

4. **Formato de números**: Los números de teléfono deben incluir el código de país para funcionar correctamente con WhatsApp.

---

## Próximos Pasos Sugeridos

### Mejoras de Funcionalidad
- Implementar edición manual de emparejamientos antes del envío
- Agregar programación de envíos para fechas futuras
- Permitir plantillas personalizables de mensajes de WhatsApp

### Mejoras de UX
- Agregar vista previa de facturas antes del envío
- Implementar drag & drop para carga de archivos
- Mostrar progreso individual por cada factura durante el envío

### Mejoras Técnicas
- Implementar reintentos automáticos para envíos fallidos
- Agregar exportación de reportes en Excel/PDF
- Crear API webhook para recibir confirmaciones de lectura de WhatsApp

---

## Soporte

Para asistencia técnica o reportar problemas, contacta al administrador del sistema.

---

**Desarrollado con Manus AI** | Versión 1.0.0 | Diciembre 2024
