import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUpload = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockRemove = vi.fn();
const mockDownload = vi.fn();
const mockFrom = vi.fn((_bucket: string) => ({
  upload: mockUpload,
  createSignedUrl: mockCreateSignedUrl,
  remove: mockRemove,
  download: mockDownload,
}));

vi.mock('../supabaseClient', () => ({
  supabase: {
    storage: {
      from: (bucket: string) => mockFrom(bucket),
    },
  },
}));

import {
  SUPABASE_DOCUMENTS_BUCKET,
  sanitizePathSegment,
  generateStoragePath,
  getSignedStorageUrl,
  uploadToSupabaseStorage,
  deleteFromSupabaseStorage,
} from '../supabaseStorage';

describe('supabaseStorage — private bucket & signed URLs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sanitizes segments and generates structured storage paths', () => {
    expect(sanitizePathSegment('  Acme / Corp: 2026*  ')).toBe('Acme_Corp_2026');
    expect(sanitizePathSegment('   ')).toBe('general');

    const path = generateStoragePath({
      contactoNombre: 'Sofía Morales',
      proyectoNombre: 'App Ventas',
      fileName: 'Propuesta Final.pdf',
    });
    expect(path).toMatch(/^Clientes\/Sof_a_Morales\/App_Ventas\/\d+_Propuesta_Final\.pdf$/);
  });

  it('passes through HTTP, HTTPS, and blob URLs without calling storage', async () => {
    expect(await getSignedStorageUrl('')).toBe('');
    expect(await getSignedStorageUrl('https://cdn.example.com/file.pdf')).toBe(
      'https://cdn.example.com/file.pdf'
    );
    expect(await getSignedStorageUrl('blob:http://localhost:3000/123')).toBe(
      'blob:http://localhost:3000/123'
    );
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('requests a signed URL from the private bucket and handles errors safely', async () => {
    mockCreateSignedUrl.mockResolvedValueOnce({
      data: { signedUrl: 'https://supabase.test/signed/doc.pdf?token=abc' },
      error: null,
    });

    const signed = await getSignedStorageUrl('Clientes/Acme/doc.pdf');
    expect(mockFrom).toHaveBeenCalledWith(SUPABASE_DOCUMENTS_BUCKET);
    expect(mockCreateSignedUrl).toHaveBeenCalledWith('Clientes/Acme/doc.pdf', 3600);
    expect(signed).toBe('https://supabase.test/signed/doc.pdf?token=abc');

    mockCreateSignedUrl.mockResolvedValueOnce({
      data: null,
      error: { message: 'Object not found' },
    });
    expect(await getSignedStorageUrl('Clientes/Acme/missing.pdf')).toBe('');
  });

  it('uploads file and resolves a signed URL for private storage access', async () => {
    mockUpload.mockResolvedValueOnce({
      data: { path: 'Clientes/Sof_a/General/123_test.pdf' },
      error: null,
    });
    mockCreateSignedUrl.mockResolvedValueOnce({
      data: { signedUrl: 'https://supabase.test/signed/123_test.pdf' },
      error: null,
    });

    const file = new Blob(['pdf-content'], { type: 'application/pdf' });
    const res = await uploadToSupabaseStorage({
      file,
      fileName: 'test.pdf',
      contactoNombre: 'Sofía',
    });

    expect(res.error).toBeNull();
    expect(res.bucket).toBe('documentos');
    expect(res.path).toBe('Clientes/Sof_a/General/123_test.pdf');
    expect(res.url).toBe('https://supabase.test/signed/123_test.pdf');
    expect(res.fileName).toBe('test.pdf');
  });

  it('deletes storage objects and returns boolean success status', async () => {
    mockRemove.mockResolvedValueOnce({ error: null });
    expect(await deleteFromSupabaseStorage('Clientes/Acme/doc.pdf')).toBe(true);

    mockRemove.mockResolvedValueOnce({ error: { message: 'Forbidden' } });
    expect(await deleteFromSupabaseStorage('Clientes/Acme/doc.pdf')).toBe(false);
  });

  it('does not create leaked URL.createObjectURL fallback when upload fails or throws (V2-A8)', async () => {
    const createObjSpy = vi.spyOn(URL, 'createObjectURL');

    mockUpload.mockResolvedValueOnce({
      data: null,
      error: { message: 'Bucket quota exceeded' },
    });

    const file = new Blob(['pdf-content'], { type: 'application/pdf' });
    const errRes = await uploadToSupabaseStorage({
      file,
      fileName: 'fail.pdf',
      contactoNombre: 'Acme',
    });

    expect(errRes.url).toBe('');
    expect(errRes.error).toBe('Bucket quota exceeded');
    expect(createObjSpy).not.toHaveBeenCalled();

    mockUpload.mockRejectedValueOnce(new Error('Network offline'));
    const catchRes = await uploadToSupabaseStorage({
      file,
      fileName: 'offline.pdf',
      contactoNombre: 'Acme',
    });

    expect(catchRes.url).toBe('');
    expect(catchRes.error).toBe('Network offline');
    expect(createObjSpy).not.toHaveBeenCalled();

    createObjSpy.mockRestore();
  });
});
