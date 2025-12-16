import axios from 'axios';

export interface WhatsAppConfig {
  apiUrl: string;
  accessToken: string;
  phoneNumberId: string;
}

export interface SendMessageResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Envía un mensaje de texto con un archivo adjunto por WhatsApp Business API
 */
export async function sendWhatsAppMessage(
  config: WhatsAppConfig,
  recipientPhone: string,
  message: string,
  documentUrl: string,
  documentFilename: string
): Promise<SendMessageResult> {
  try {
    // Asegurar que el número tenga el formato correcto (con código de país)
    let formattedPhone = recipientPhone.replace(/[\s\-\(\)]/g, '');
    if (!formattedPhone.startsWith('+')) {
      // Si no tiene +, asumir que falta el código de país
      // Este es un ejemplo, ajustar según el país objetivo
      formattedPhone = `+${formattedPhone}`;
    }

    const response = await axios.post(
      `${config.apiUrl}/${config.phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedPhone,
        type: 'document',
        document: {
          link: documentUrl,
          filename: documentFilename,
          caption: message,
        },
      },
      {
        headers: {
          'Authorization': `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000, // 30 segundos
      }
    );

    if (response.data && response.data.messages && response.data.messages[0]) {
      return {
        success: true,
        messageId: response.data.messages[0].id,
      };
    }

    return {
      success: false,
      error: 'Respuesta inesperada de WhatsApp API',
    };

  } catch (error) {
    console.error('Error sending WhatsApp message:', error);
    
    if (axios.isAxiosError(error)) {
      const errorMessage = error.response?.data?.error?.message || error.message;
      return {
        success: false,
        error: `Error de WhatsApp API: ${errorMessage}`,
      };
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error desconocido',
    };
  }
}

/**
 * Valida la configuración de WhatsApp Business API
 */
export async function validateWhatsAppConfig(config: WhatsAppConfig): Promise<{ valid: boolean; error?: string }> {
  try {
    // Intentar obtener información del número de teléfono
    const response = await axios.get(
      `${config.apiUrl}/${config.phoneNumberId}`,
      {
        headers: {
          'Authorization': `Bearer ${config.accessToken}`,
        },
        timeout: 10000,
      }
    );

    if (response.status === 200) {
      return { valid: true };
    }

    return {
      valid: false,
      error: 'No se pudo validar la configuración de WhatsApp',
    };

  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorMessage = error.response?.data?.error?.message || error.message;
      return {
        valid: false,
        error: `Error de validación: ${errorMessage}`,
      };
    }

    return {
      valid: false,
      error: 'Error al validar configuración de WhatsApp',
    };
  }
}

/**
 * Simula el envío de mensajes (para testing sin credenciales reales)
 */
export async function simulateWhatsAppMessage(
  recipientPhone: string,
  message: string,
  documentUrl: string
): Promise<SendMessageResult> {
  // Simular delay de red
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));

  // Simular 95% de éxito
  const success = Math.random() > 0.05;

  if (success) {
    return {
      success: true,
      messageId: `sim_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };
  } else {
    return {
      success: false,
      error: 'Simulación de error de red',
    };
  }
}
