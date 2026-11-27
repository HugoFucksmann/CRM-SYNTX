import { supabase } from './supabaseClient';
import { logger } from './logger';

export const SUPABASE_DOCUMENTS_BUCKET = 'documentos';

export interface StorageUploadResult {
  path: string;
  url: string;
  bucket: string;
  size: number;
  mimeType: string;
  fileName: string;
  error?: string | null;
}

export function sanitizePathSegment(segment: string): string {
  return segment
    .trim()
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, '_')
    .replace(/[^\w.-]/g, '_')
    .substring(0, 80) || 'general';
}

export function generateStoragePath({
  contactoNombre,
  proyectoNombre,
  fileName,
}: {
  contactoNombre?: string | null;
  proyectoNombre?: string | null;
  fileName: string;
}): string {
  const safeClient = sanitizePathSegment(contactoNombre || 'Sin_Cliente');
  const safeProject = sanitizePathSegment(proyectoNombre || 'General');
  // eslint-disable-next-line no-control-regex
  const safeFile = fileName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '').replace(/\s+/g, '_');
  
  // Format: Clientes/Nombre_Cliente/Proyecto/archivo.pdf
  return `Clientes/${safeClient}/${safeProject}/${Date.now()}_${safeFile}`;
}

export async function uploadToSupabaseStorage({
  file,
  fileName,
  contactoNombre,
  proyectoNombre,
  bucket = SUPABASE_DOCUMENTS_BUCKET,
  contentType,
}: {
  file: File | Blob;
  fileName: string;
  contactoNombre?: string | null;
  proyectoNombre?: string | null;
  bucket?: string;
  contentType?: string;
}): Promise<StorageUploadResult> {
  const filePath = generateStoragePath({ contactoNombre, proyectoNombre, fileName });
  const detectedType = contentType || (file instanceof File ? file.type : 'application/pdf');

  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: detectedType,
      });

    if (error) {
      logger.warn('supabaseStorage', 'Supabase storage upload error', error);
      return {
        path: filePath,
        url: '',
        bucket,
        size: file.size,
        mimeType: detectedType,
        fileName,
        error: error.message,
      };
    }

    // Generate a temporary signed URL since the bucket is private
    const { data: signedData } = await supabase.storage
      .from(bucket)
      .createSignedUrl(data.path, 3600);

    return {
      path: data.path,
      url: signedData?.signedUrl || '',
      bucket,
      size: file.size,
      mimeType: detectedType,
      fileName,
      error: null,
    };
  } catch (err: unknown) {
    logger.error('supabaseStorage', 'Unexpected error during storage upload', err);
    return {
      path: filePath,
      url: '',
      bucket,
      size: file.size,
      mimeType: detectedType,
      fileName,
      error: err instanceof Error ? err.message : 'Error de subida a Supabase Storage',
    };
  }
}

export async function getSignedStorageUrl(
  path: string,
  bucket = SUPABASE_DOCUMENTS_BUCKET,
  expiresInSeconds: number = 3600
): Promise<string> {
  if (!path) return '';

  // Already an HTTP/blob URL (e.g. external link or local fallback)
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:')) {
    return path;
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    logger.warn('supabaseStorage', 'Error generating signed URL from private bucket', error?.message);
    return '';
  }

  return data.signedUrl;
}

export async function getStorageFileUrl(
  path: string,
  bucket = SUPABASE_DOCUMENTS_BUCKET
): Promise<string> {
  return getSignedStorageUrl(path, bucket, 3600);
}

export async function downloadFromSupabaseStorage(
  path: string,
  bucket = SUPABASE_DOCUMENTS_BUCKET
): Promise<Blob | null> {
  try {
    const { data, error } = await supabase.storage.from(bucket).download(path);
    if (error) {
      logger.error('supabaseStorage', 'Error downloading from Supabase storage', error);
      return null;
    }
    return data;
  } catch (e) {
    logger.error('supabaseStorage', 'Storage download failed', e);
    return null;
  }
}

export async function deleteFromSupabaseStorage(
  path: string,
  bucket = SUPABASE_DOCUMENTS_BUCKET
): Promise<boolean> {
  try {
    const { error } = await supabase.storage.from(bucket).remove([path]);
    if (error) {
      logger.warn('supabaseStorage', 'Error deleting file from Supabase storage', error);
      return false;
    }
    return true;
  } catch (e) {
    logger.warn('supabaseStorage', 'Delete storage failed', e);
    return false;
  }
}
