/**
 * Sistema de procesamiento de plantillas de mensajes con variables dinámicas
 */

export interface TemplateVariables {
  nombre: string;
  numero_factura: string;
  monto?: string;
  fecha?: string;
  email?: string;
  telefono?: string;
}

/**
 * Variables disponibles para usar en las plantillas
 */
export const AVAILABLE_VARIABLES = [
  { key: 'nombre', label: 'Nombre del Cliente', example: 'Juan Pérez' },
  { key: 'numero_factura', label: 'Número de Factura', example: '12345' },
  { key: 'monto', label: 'Monto Total', example: '$1,500.00' },
  { key: 'fecha', label: 'Fecha de Emisión', example: '15/12/2024' },
  { key: 'email', label: 'Email del Cliente', example: 'cliente@ejemplo.com' },
  { key: 'telefono', label: 'Teléfono del Cliente', example: '+521234567890' },
];

/**
 * Procesa una plantilla reemplazando las variables con sus valores reales
 */
export function processTemplate(template: string, variables: TemplateVariables): string {
  let processed = template;

  // Reemplazar cada variable
  Object.entries(variables).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      processed = processed.replace(regex, value);
    }
  });

  // Limpiar variables no reemplazadas (opcional)
  processed = processed.replace(/\{\{[^}]+\}\}/g, '');

  return processed;
}

/**
 * Valida que una plantilla tenga formato correcto
 */
export function validateTemplate(template: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!template || template.trim().length === 0) {
    errors.push('La plantilla no puede estar vacía');
    return { valid: false, errors };
  }

  if (template.length > 1000) {
    errors.push('La plantilla no puede exceder 1000 caracteres');
  }

  // Verificar que las variables estén bien formadas
  const variablePattern = /\{\{([^}]+)\}\}/g;
  const matches = template.match(variablePattern);

  if (matches) {
    const validKeys = AVAILABLE_VARIABLES.map(v => v.key);
    
    matches.forEach(match => {
      const key = match.replace(/\{\{|\}\}/g, '').trim();
      if (!validKeys.includes(key)) {
        errors.push(`Variable desconocida: {{${key}}}`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Extrae las variables usadas en una plantilla
 */
export function extractVariables(template: string): string[] {
  const variablePattern = /\{\{([^}]+)\}\}/g;
  const matches = template.match(variablePattern);

  if (!matches) return [];

  return matches.map(match => match.replace(/\{\{|\}\}/g, '').trim());
}

/**
 * Genera un mensaje de vista previa con datos de ejemplo
 */
export function generatePreview(template: string): string {
  const exampleVariables: TemplateVariables = {
    nombre: 'Juan Pérez',
    numero_factura: '12345',
    monto: '$1,500.00',
    fecha: '15/12/2024',
    email: 'juan@ejemplo.com',
    telefono: '+521234567890',
  };

  return processTemplate(template, exampleVariables);
}
