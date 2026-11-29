import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import {
  sanitizePathSegment,
  downloadFromSupabaseStorage,
  getSignedStorageUrl,
} from './supabaseStorage';
import { Documento } from '../types/crm';
import { generateDocumentoPDFBlob } from './pdfGenerator';
import { logger } from './logger';
import { sanitizeExternalUrl, safeSetStorage } from './utils';

const DB_NAME = 'crm_fs_db';
const STORE_NAME = 'handles';
const HANDLE_KEY = 'root_dir_handle';

interface LocalFileWritable {
  write: (data: Blob) => Promise<void>;
  close: () => Promise<void>;
}

interface LocalFileHandle {
  createWritable: () => Promise<LocalFileWritable>;
}

interface LocalDirectoryPermissionOptions {
  mode?: 'read' | 'readwrite';
}

export interface LocalDirectoryHandle {
  name: string;
  queryPermission: (options?: LocalDirectoryPermissionOptions) => Promise<PermissionState>;
  requestPermission: (options?: LocalDirectoryPermissionOptions) => Promise<PermissionState>;
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<LocalDirectoryHandle>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<LocalFileHandle>;
}

// Open IndexedDB to persist FileSystemDirectoryHandle
function getDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const isFileSystemAccessSupported = (): boolean => {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
};

function closeDBSafely(db: IDBDatabase | null) {
  if (!db) return;
  try {
    db.close();
  } catch {
    // ignore close errors
  }
}

// Store directory handle in IndexedDB
export async function setStoredDirectoryHandle(handle: LocalDirectoryHandle): Promise<void> {
  const db = await getDB();
  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
      tx.oncomplete = () => {
        closeDBSafely(db);
        resolve();
      };
      tx.onerror = () => {
        const err = tx.error;
        closeDBSafely(db);
        reject(err);
      };
      tx.onabort = () => {
        const err = tx.error;
        closeDBSafely(db);
        reject(err || new Error('IndexedDB transaction aborted'));
      };
    } catch (err) {
      closeDBSafely(db);
      reject(err);
    }
  });
}

// Retrieve stored directory handle from IndexedDB
export async function getStoredDirectoryHandle(): Promise<LocalDirectoryHandle | null> {
  let db: IDBDatabase | null = null;
  try {
    db = await getDB();
    const activeDb = db;
    return await new Promise(resolve => {
      let result: LocalDirectoryHandle | null = null;
      try {
        const tx = activeDb.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(HANDLE_KEY);
        req.onsuccess = () => {
          result = (req.result as LocalDirectoryHandle | undefined) || null;
        };
        tx.oncomplete = () => {
          closeDBSafely(activeDb);
          resolve(result);
        };
        tx.onerror = () => {
          closeDBSafely(activeDb);
          resolve(null);
        };
        tx.onabort = () => {
          closeDBSafely(activeDb);
          resolve(null);
        };
      } catch {
        closeDBSafely(activeDb);
        resolve(null);
      }
    });
  } catch {
    closeDBSafely(db);
    return null;
  }
}

// Remove stored directory handle
export async function clearStoredDirectoryHandle(): Promise<void> {
  let db: IDBDatabase | null = null;
  try {
    db = await getDB();
    const activeDb = db;
    return await new Promise(resolve => {
      try {
        const tx = activeDb.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(HANDLE_KEY);
        tx.oncomplete = () => {
          closeDBSafely(activeDb);
          resolve();
        };
        tx.onerror = () => {
          closeDBSafely(activeDb);
          resolve();
        };
        tx.onabort = () => {
          closeDBSafely(activeDb);
          resolve();
        };
      } catch {
        closeDBSafely(activeDb);
        resolve();
      }
    });
  } catch {
    closeDBSafely(db);
  }
}

// Prompt user to select a folder on their PC
export async function selectLocalRootDirectory(): Promise<{ name: string; handle: LocalDirectoryHandle } | null> {
  if (!isFileSystemAccessSupported()) {
    throw new Error('Tu navegador no soporta la API nativa de acceso a carpetas locales (File System Access). Se usará descarga directa.');
  }

  try {
    const win = window as Window & {
      showDirectoryPicker?: (options?: {
        id?: string;
        mode?: 'read' | 'readwrite';
        startIn?: string;
      }) => Promise<LocalDirectoryHandle>;
    };
    const handle = await win.showDirectoryPicker?.({
      id: 'crm_clientes_root',
      mode: 'readwrite',
      startIn: 'documents',
    });

    if (handle) {
      await setStoredDirectoryHandle(handle);
      safeSetStorage('crm_local_folder_name', handle.name);
      return { name: handle.name, handle };
    }
    return null;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    if (typeof err === 'object' && err !== null && 'name' in err && (err as { name?: string }).name === 'AbortError') {
      return null;
    }
    throw err;
  }
}

// Verify permission for stored handle
export async function verifyPermission(fileHandle: LocalDirectoryHandle, readWrite = true): Promise<boolean> {
  const options: LocalDirectoryPermissionOptions = {};
  if (readWrite) {
    options.mode = 'readwrite';
  }
  if ((await fileHandle.queryPermission(options)) === 'granted') {
    return true;
  }
  if ((await fileHandle.requestPermission(options)) === 'granted') {
    return true;
  }
  return false;
}

export interface SaveLocalFileResult {
  savedLocally: boolean;
  localPath: string;
  method: 'filesystem_api' | 'browser_download';
  error?: string;
}

/**
 * Saves a file to the client/project folder hierarchy on the local PC.
 * If File System Access API is connected, writes directly to `[Root]/[Cliente]/[Proyecto]/[archivo]`.
 * Otherwise, triggers a browser download with structured naming.
 */
export async function saveFileToLocalPC({
  blob,
  fileName,
  contactoNombre,
  proyectoNombre,
  autoDownloadFallback = true,
}: {
  blob: Blob;
  fileName: string;
  contactoNombre?: string | null;
  proyectoNombre?: string | null;
  autoDownloadFallback?: boolean;
}): Promise<SaveLocalFileResult> {
  const clientFolder = sanitizePathSegment(contactoNombre || 'Sin_Cliente');
  const projectFolder = sanitizePathSegment(proyectoNombre || 'General');
  // eslint-disable-next-line no-control-regex
  const safeFileName = fileName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '').replace(/\s+/g, '_');
  const structuredRelativePath = `${clientFolder}/${projectFolder}/${safeFileName}`;

  try {
    const handle = await getStoredDirectoryHandle();
    if (handle && isFileSystemAccessSupported()) {
      const hasPermission = await verifyPermission(handle, true);
      if (hasPermission) {
        // 1. Get or create Client folder
        const clientDirHandle = await handle.getDirectoryHandle(clientFolder, { create: true });
        
        // 2. Get or create Project folder inside Client folder
        const projectDirHandle = await clientDirHandle.getDirectoryHandle(projectFolder, { create: true });
        
        // 3. Create or replace file
        const fileHandle = await projectDirHandle.getFileHandle(safeFileName, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();

        return {
          savedLocally: true,
          localPath: `${handle.name}/${structuredRelativePath}`,
          method: 'filesystem_api',
        };
      }
    }
  } catch (err: unknown) {
    logger.warn('localFileSystem', 'No se pudo escribir directamente vía File System Access API; usando descarga del navegador', err);
  }

  // Fallback: Browser download with client-structured filename
  if (autoDownloadFallback) {
    const fallbackFileName = `[${clientFolder}]_[${projectFolder}]_${safeFileName}`;
    saveAs(blob, fallbackFileName);
  }

  return {
    savedLocally: true,
    localPath: structuredRelativePath,
    method: 'browser_download',
  };
}

/**
 * Generates and downloads a complete ZIP archive organizing all CRM documents
 * in Client and Project subfolders.
 */
export async function exportAllDocumentsAsZip({
  documentos,
  onProgress,
}: {
  documentos: Documento[];
  onProgress?: (percent: number, currentFileName: string) => void;
}): Promise<void> {
  const zip = new JSZip();
  const rootFolder = zip.folder('CRM_Clientes_Archivos');

  let processed = 0;
  const total = documentos.length;

  for (const doc of documentos) {
    const clientName = sanitizePathSegment(doc.contacto?.nombre || 'Sin_Cliente');
    const projectName = sanitizePathSegment(
      doc.proyecto?.nombre || doc.proyecto?.nombre_proyecto || doc.negocio?.nombre_proyecto || 'General'
    );
    const fileName = doc.archivo_nombre || `${doc.tipo}_${doc.numero_documento}.pdf`;

    onProgress?.(Math.round((processed / (total || 1)) * 100), `${clientName}/${fileName}`);

    try {
      if (['presupuesto', 'propuesta', 'brief', 'contrato', 'factura'].includes(doc.tipo)) {
        // Generate fresh PDF directly from stored database data in memory
        const blob = generateDocumentoPDFBlob(doc);
        rootFolder?.folder(clientName)?.folder(projectName)?.file(fileName, blob);
      } else if (doc.storage_path) {
        const blob = await downloadFromSupabaseStorage(
          doc.storage_path,
          doc.storage_bucket || 'documentos'
        );
        if (blob) {
          rootFolder?.folder(clientName)?.folder(projectName)?.file(fileName, blob);
        } else {
          const signedUrl = await getSignedStorageUrl(
            doc.storage_path,
            doc.storage_bucket || 'documentos'
          );
          if (signedUrl) {
            const resp = await fetch(signedUrl);
            if (resp.ok) {
              const fetchedBlob = await resp.blob();
              rootFolder?.folder(clientName)?.folder(projectName)?.file(fileName, fetchedBlob);
            }
          }
        }
      } else if (doc.url_externa) {
        const safeExternalUrl = sanitizeExternalUrl(doc.url_externa, { allowBlob: true });
        if (safeExternalUrl) {
          // Fetch external attachment if available
          const resp = await fetch(safeExternalUrl);
          if (resp.ok) {
            const blob = await resp.blob();
            rootFolder?.folder(clientName)?.folder(projectName)?.file(fileName, blob);
          }
        }
      }
    } catch (e) {
      logger.warn('localFileSystem', `No se pudo incluir el archivo ${fileName} en el ZIP`, e);
    }
    processed++;
  }

  onProgress?.(100, 'Comprimiendo archivo ZIP...');
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const dateStr = new Date().toISOString().split('T')[0];
  saveAs(zipBlob, `CRM_Clientes_Estructura_Carpetas_${dateStr}.zip`);
}
