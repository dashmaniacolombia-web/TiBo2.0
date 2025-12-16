import * as pdfParse from 'pdf-parse';
import { storagePut } from './storage';
import { nanoid } from 'nanoid';

export interface ExtractedPDFData {
  invoiceNumber: string;
  clientName?: string;
  amount?: string;
  date?: string;
  rawText: string;
}

export interface ProcessedPDF {
  fileName: string;
  fileKey: string;
  fileUrl: string;
  extractedData: ExtractedPDFData;
}

/**
 * Extrae el número de factura del nombre del archivo
 * Patrón esperado: factura_12345.pdf
 */
export function extractInvoiceNumberFromFilename(filename: string): string | null {
  // Remover extensión
  const nameWithoutExt = filename.replace(/\.pdf$/i, '');
  
  // Buscar patrón factura_XXXXX
  const match = nameWithoutExt.match(/factura[_\-\s]*(\d+)/i);
  if (match && match[1]) {
    return match[1];
  }

  // Si no coincide con el patrón, buscar cualquier número
  const numberMatch = nameWithoutExt.match(/(\d+)/);
  if (numberMatch && numberMatch[1]) {
    return numberMatch[1];
  }

  return null;
}

/**
 * Extrae información del contenido del PDF
 */
export async function extractPDFData(buffer: Buffer): Promise<ExtractedPDFData | null> {
  try {
    const data = await (pdfParse as any).default(buffer);
    const text = data.text;

    // Buscar número de factura en el texto
    const invoicePatterns = [
      /factura[:\s#]*(\d+)/i,
      /invoice[:\s#]*(\d+)/i,
      /n[úu]mero[:\s]*(\d+)/i,
      /no\.[:\s]*(\d+)/i,
    ];

    let invoiceNumber = '';
    for (const pattern of invoicePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        invoiceNumber = match[1];
        break;
      }
    }

    // Buscar nombre de cliente
    const clientPatterns = [
      /cliente[:\s]+([^\n]+)/i,
      /client[:\s]+([^\n]+)/i,
      /se[ñn]or[:\s]+([^\n]+)/i,
      /nombre[:\s]+([^\n]+)/i,
    ];

    let clientName = '';
    for (const pattern of clientPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        clientName = match[1].trim();
        break;
      }
    }

    // Buscar monto total
    const amountPatterns = [
      /total[:\s]*\$?\s*([\d,\.]+)/i,
      /monto[:\s]*\$?\s*([\d,\.]+)/i,
      /amount[:\s]*\$?\s*([\d,\.]+)/i,
    ];

    let amount = '';
    for (const pattern of amountPatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        amount = match[1].trim();
        break;
      }
    }

    // Buscar fecha
    const datePatterns = [
      /fecha[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
      /date[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
      /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/,
    ];

    let date = '';
    for (const pattern of datePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        date = match[1].trim();
        break;
      }
    }

    return {
      invoiceNumber,
      clientName: clientName || undefined,
      amount: amount || undefined,
      date: date || undefined,
      rawText: text.substring(0, 500), // Primeros 500 caracteres
    };

  } catch (error) {
    console.error('Error extracting PDF data:', error);
    return null;
  }
}

/**
 * Procesa un archivo PDF: extrae datos y lo sube a S3
 */
export async function processPDFFile(
  buffer: Buffer,
  fileName: string
): Promise<ProcessedPDF | null> {
  try {
    // Extraer número de factura del nombre del archivo
    const invoiceNumber = extractInvoiceNumberFromFilename(fileName);
    if (!invoiceNumber) {
      throw new Error(`No se pudo extraer número de factura del archivo: ${fileName}`);
    }

    // Extraer datos del contenido del PDF
    const extractedData = await extractPDFData(buffer);
    
    // Si no se encontró número en el contenido, usar el del nombre de archivo
    const finalData: ExtractedPDFData = extractedData 
      ? { ...extractedData, invoiceNumber: extractedData.invoiceNumber || invoiceNumber }
      : { invoiceNumber, rawText: '' };

    // Generar clave única para S3
    const randomSuffix = nanoid(8);
    const fileKey = `invoices/${invoiceNumber}-${randomSuffix}.pdf`;

    // Subir a S3
    const { url } = await storagePut(fileKey, buffer, 'application/pdf');

    return {
      fileName,
      fileKey,
      fileUrl: url,
      extractedData: finalData,
    };

  } catch (error) {
    console.error(`Error processing PDF ${fileName}:`, error);
    return null;
  }
}

/**
 * Valida que un buffer sea un archivo PDF válido
 */
export async function validatePDFFile(buffer: Buffer): Promise<{ valid: boolean; error?: string }> {
  try {
    await (pdfParse as any).default(buffer);
    return { valid: true };
  } catch (error) {
    return { 
      valid: false, 
      error: 'El archivo no es un PDF válido o está corrupto' 
    };
  }
}
