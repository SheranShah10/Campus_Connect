import type { FileAttachment } from './types';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });

  const payload = await res.json().catch(() => ({
    success: false,
    error: { code: 'PARSE_ERROR', message: 'Invalid server response' },
  }));

  if (!res.ok || payload.success === false) {
    throw new ApiError(
      res.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.error?.message || `Request failed with status ${res.status}`
    );
  }

  return payload.data as T;
}

export async function uploadImageFile(
  file: File,
  folder: 'images' | 'avatars' = 'images'
): Promise<FileAttachment> {
  const form = new FormData();
  form.append('file', file);
  const data = await apiRequest<{ file: FileAttachment }>(
    `/uploads/image?folder=${folder}`,
    {
      method: 'POST',
      body: form,
    }
  );
  return data.file;
}

export async function uploadDocumentFile(file: File): Promise<FileAttachment> {
  const form = new FormData();
  form.append('file', file);
  const data = await apiRequest<{ file: FileAttachment }>('/uploads/document', {
    method: 'POST',
    body: form,
  });
  return data.file;
}
