# Guía de Configuración de WhatsApp Business API

## Resumen

Este documento proporciona instrucciones detalladas para configurar WhatsApp Business API en el sistema de gestión y entrega de facturas. La aplicación actualmente funciona en **modo de simulación** para pruebas, pero puede conectarse a WhatsApp Business API real siguiendo esta guía.

---

## Requisitos Previos

Para utilizar WhatsApp Business API necesitas:

1. **Cuenta de Meta Business**: Una cuenta verificada en Meta Business Suite
2. **Número de teléfono dedicado**: Un número que no esté registrado en WhatsApp personal
3. **Verificación empresarial**: Tu empresa debe estar verificada por Meta
4. **Acceso a WhatsApp Business API**: Aprobación de Meta para usar la API

---

## Proceso de Configuración

### Paso 1: Crear Aplicación en Meta for Developers

1. Accede a [Meta for Developers](https://developers.facebook.com/)
2. Ve a **Mis Aplicaciones** → **Crear Aplicación**
3. Selecciona el tipo **Empresa**
4. Completa la información de tu aplicación
5. En el panel de la aplicación, agrega el producto **WhatsApp**

### Paso 2: Configurar WhatsApp Business

1. En la sección de WhatsApp, ve a **Configuración**
2. Agrega tu número de teléfono empresarial
3. Verifica el número mediante el código SMS/llamada
4. Espera la aprobación de Meta (puede tardar hasta 48 horas)

### Paso 3: Obtener Credenciales de API

Una vez aprobado, necesitarás tres valores clave:

| Parámetro | Descripción | Dónde encontrarlo |
|-----------|-------------|-------------------|
| **API URL** | URL base de la API de WhatsApp | `https://graph.facebook.com/v18.0` |
| **Access Token** | Token de acceso permanente | Panel de WhatsApp → Configuración → Tokens de acceso |
| **Phone Number ID** | ID único de tu número de WhatsApp | Panel de WhatsApp → Configuración → Números de teléfono |

### Paso 4: Configurar Variables de Entorno

Actualmente, el sistema está configurado para usar **modo de simulación**. Para activar WhatsApp Business API real, debes modificar el código en `client/src/pages/Home.tsx`:

```typescript
// Cambiar esta línea:
const deliveryResult = await startDeliveryMutation.mutateAsync({
  useSimulation: true, // ← Cambiar a false
});

// Por esta:
const deliveryResult = await startDeliveryMutation.mutateAsync({
  useSimulation: false,
  whatsappConfig: {
    apiUrl: "https://graph.facebook.com/v18.0",
    accessToken: "TU_ACCESS_TOKEN_AQUI",
    phoneNumberId: "TU_PHONE_NUMBER_ID_AQUI",
  },
});
```

**Importante**: Por seguridad, estas credenciales deberían almacenarse en variables de entorno del servidor, no en el código del cliente. Se recomienda crear un procedimiento tRPC protegido que lea estas credenciales desde variables de entorno.

---

## Mejora Recomendada: Almacenamiento Seguro de Credenciales

Para producción, se recomienda implementar el siguiente flujo:

### 1. Agregar Variables de Entorno

Crear las siguientes variables en el panel de configuración de Manus:

```
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
WHATSAPP_ACCESS_TOKEN=tu_token_aqui
WHATSAPP_PHONE_NUMBER_ID=tu_phone_id_aqui
```

### 2. Modificar el Backend

Actualizar `server/routers.ts` para leer estas variables:

```typescript
delivery: router({
  startBatchDelivery: protectedProcedure
    .input(z.object({
      useSimulation: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      // Leer credenciales desde variables de entorno
      const whatsappConfig = {
        apiUrl: process.env.WHATSAPP_API_URL || '',
        accessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
        phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
      };

      // Validar que existan las credenciales
      const hasCredentials = whatsappConfig.apiUrl && 
                            whatsappConfig.accessToken && 
                            whatsappConfig.phoneNumberId;

      // Usar simulación si no hay credenciales
      const useSimulation = input.useSimulation || !hasCredentials;

      // ... resto del código
    }),
}),
```

### 3. Actualizar el Frontend

Simplificar la llamada en `client/src/pages/Home.tsx`:

```typescript
const deliveryResult = await startDeliveryMutation.mutateAsync({
  useSimulation: false, // El backend decidirá automáticamente
});
```

---

## Formato de Mensajes de WhatsApp

El sistema envía mensajes con el siguiente formato:

**Tipo**: Documento PDF adjunto  
**Mensaje**: "Hola [Nombre del Cliente], adjunto encontrarás tu factura [Número de Factura]."  
**Archivo**: PDF de la factura almacenado en S3

---

## Límites y Restricciones

WhatsApp Business API tiene las siguientes limitaciones:

| Aspecto | Límite |
|---------|--------|
| **Mensajes por día** | Varía según el tier de tu cuenta (1,000 - ilimitado) |
| **Tamaño de archivo** | Máximo 100 MB por documento |
| **Formato de número** | Debe incluir código de país (ej: +521234567890) |
| **Ventana de conversación** | 24 horas desde el último mensaje del cliente |

---

## Solución de Problemas

### Error: "Invalid phone number format"

**Causa**: El número no incluye el código de país o tiene caracteres inválidos.

**Solución**: Asegúrate de que los números en el Excel tengan el formato `+[código país][número]`, por ejemplo: `+521234567890`

### Error: "Access token expired"

**Causa**: El token de acceso ha caducado.

**Solución**: Genera un nuevo token permanente en el panel de Meta for Developers.

### Error: "Message quota exceeded"

**Causa**: Has superado el límite diario de mensajes.

**Solución**: Espera 24 horas o solicita un aumento de tier a Meta.

### Error: "Phone number not registered"

**Causa**: El número de teléfono del destinatario no tiene WhatsApp.

**Solución**: El sistema marcará automáticamente estos envíos como fallidos. Verifica los números en el monitor de eventos.

---

## Modo de Simulación

El sistema incluye un modo de simulación que:

- **No envía mensajes reales** por WhatsApp
- **Simula delays de red** (500-1500ms por mensaje)
- **Genera IDs de mensaje** ficticios
- **Simula 95% de tasa de éxito** para pruebas realistas
- **Registra todos los eventos** en el monitor de actividad

Este modo es ideal para:
- Probar el flujo completo sin consumir cuota de mensajes
- Validar el procesamiento de Excel y PDFs
- Verificar el emparejamiento de facturas con clientes
- Entrenar al personal en el uso del sistema

---

## Costos

WhatsApp Business API es un servicio de pago. Los costos varían según:

- **País de destino** del mensaje
- **Tipo de conversación** (iniciada por empresa o cliente)
- **Volumen mensual** de mensajes

Consulta la [documentación oficial de precios de Meta](https://developers.facebook.com/docs/whatsapp/pricing) para información actualizada.

---

## Recursos Adicionales

- [Documentación oficial de WhatsApp Business API](https://developers.facebook.com/docs/whatsapp)
- [Guía de inicio rápido](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started)
- [Referencia de API](https://developers.facebook.com/docs/whatsapp/cloud-api/reference)
- [Políticas de WhatsApp Business](https://www.whatsapp.com/legal/business-policy)

---

## Soporte

Para asistencia técnica con WhatsApp Business API, contacta al soporte de Meta Business a través de [Meta Business Help Center](https://business.facebook.com/help).
