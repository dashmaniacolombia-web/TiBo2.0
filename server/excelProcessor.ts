import * as XLSX from 'xlsx';
import { InsertClient } from '../drizzle/schema';

export interface ExcelRow {
  nombre?: string;
  telefono?: string;
  email?: string;
  [key: string]: any;
}

export interface ProcessedExcelData {
  clients: InsertClient[];
  errors: string[];
}

/**
 * Procesa un archivo Excel y extrae información de clientes
 * Columnas esperadas: nombre de cliente, número de teléfono, email
 */
export async function processExcelFile(buffer: Buffer): Promise<ProcessedExcelData> {
  const errors: string[] = [];
  const clients: InsertClient[] = [];

  try {
    // Leer el archivo Excel
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    
    // Obtener la primera hoja
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new Error('El archivo Excel no contiene hojas');
    }

    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) {
      throw new Error('No se pudo leer la hoja del archivo Excel');
    }

    // Convertir a JSON
    const jsonData: ExcelRow[] = XLSX.utils.sheet_to_json(worksheet, { 
      raw: false,
      defval: ''
    });

    if (jsonData.length === 0) {
      throw new Error('El archivo Excel está vacío');
    }

    // Detectar nombres de columnas (case-insensitive y flexible)
    const firstRow = jsonData[0];
    if (!firstRow) {
      throw new Error('No se pudo leer la primera fila del Excel');
    }

    const columnNames = Object.keys(firstRow);
    
    // Buscar columnas relevantes
    const nameColumn = columnNames.find(col => 
      /nombre|name|cliente|client/i.test(col)
    );
    const phoneColumn = columnNames.find(col => 
      /tel[eé]fono|phone|celular|m[oó]vil/i.test(col)
    );
    const emailColumn = columnNames.find(col => 
      /email|correo|e-mail/i.test(col)
    );

    if (!nameColumn) {
      errors.push('No se encontró columna de nombre de cliente');
    }
    if (!phoneColumn) {
      errors.push('No se encontró columna de número de teléfono');
    }

    if (errors.length > 0) {
      return { clients: [], errors };
    }

    // Procesar cada fila
    jsonData.forEach((row, index) => {
      const rowNumber = index + 2; // +2 porque Excel empieza en 1 y tiene header

      const name = nameColumn ? String(row[nameColumn] || '').trim() : '';
      const phone = phoneColumn ? String(row[phoneColumn] || '').trim() : '';
      const email = emailColumn ? String(row[emailColumn] || '').trim() : '';

      // Validar datos obligatorios
      if (!name) {
        errors.push(`Fila ${rowNumber}: Nombre de cliente vacío`);
        return;
      }

      if (!phone) {
        errors.push(`Fila ${rowNumber}: Número de teléfono vacío`);
        return;
      }

      // Limpiar número de teléfono (remover espacios, guiones, paréntesis)
      const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
      
      // Validar formato de teléfono básico
      if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) {
        errors.push(`Fila ${rowNumber}: Formato de teléfono inválido (${phone})`);
        return;
      }

      // Validar email si existe
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push(`Fila ${rowNumber}: Formato de email inválido (${email})`);
        return;
      }

      clients.push({
        name,
        phone: cleanPhone,
        email: email || null,
      });
    });

    return { clients, errors };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido';
    return { 
      clients: [], 
      errors: [`Error al procesar archivo Excel: ${errorMessage}`] 
    };
  }
}

/**
 * Valida que un buffer sea un archivo Excel válido
 */
export function validateExcelFile(buffer: Buffer): { valid: boolean; error?: string } {
  try {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return { valid: false, error: 'El archivo no contiene hojas' };
    }

    return { valid: true };
  } catch (error) {
    return { 
      valid: false, 
      error: 'El archivo no es un Excel válido o está corrupto' 
    };
  }
}
