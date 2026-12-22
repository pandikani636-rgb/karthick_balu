import api, { API_BASE_URL, getAssetUrl } from '../services/api';

// 512 KB binary chunks safely bypass nginx default 1MB, Cloudflare, and Vercel 4.5MB limits
const PDF_CHUNK_SIZE = 512 * 1024;
const DIRECT_UPLOAD_THRESHOLD = 700 * 1024;

/**
 * Returns the reliable backend binary streaming URL for any PdfCatalog record or ID.
 * Falls back to getAssetUrl(fileUrl) only when no catalog ID is available.
 */
export const getCatalogStreamUrl = (catalogOrId, fallbackUrl = '') => {
  const id =
    typeof catalogOrId === 'string'
      ? catalogOrId
      : catalogOrId?._id || catalogOrId?.catalogId || '';

  if (id) {
    return `${API_BASE_URL}/pdf-catalog/${id}/file`;
  }

  const rawUrl =
    fallbackUrl || (typeof catalogOrId === 'object' ? catalogOrId?.fileUrl || '' : '');
  return rawUrl ? getAssetUrl(rawUrl) : '';
};

export const generatePdfUploadId = () => {
  const rand = Math.random().toString(36).slice(2, 10);
  return `pdf_${Date.now()}_${rand}`;
};

/**
 * Uploads a single PDF binary in 512KB chunks to /pdf-catalog/admin/upload-chunk,
 * then finalizes on /pdf-catalog/admin/complete-upload.
 * If catalogId is supplied, attaches/replaces the PDF binary on that existing record
 * without losing its extracted products, pricing, or discounts.
 */
export const uploadPdfFileChunked = async ({
  file,
  catalogId = '',
  metadata = {},
  extractedText = '',
  onProgress,
}) => {
  if (!file) {
    throw new Error('No PDF file selected.');
  }

  const uploadId = generatePdfUploadId();
  const totalChunks = Math.max(1, Math.ceil(file.size / PDF_CHUNK_SIZE));

  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
    const start = chunkIndex * PDF_CHUNK_SIZE;
    const end = Math.min(file.size, start + PDF_CHUNK_SIZE);
    const slice = file.slice(start, end);

    const formData = new FormData();
    formData.append('uploadId', uploadId);
    formData.append('chunkIndex', String(chunkIndex));
    formData.append('totalChunks', String(totalChunks));
    formData.append('chunk', new Blob([slice], { type: 'application/pdf' }), 'chunk.pdf');

    let uploaded = false;
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await api.post('/pdf-catalog/admin/upload-chunk', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        uploaded = true;
        break;
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
    }

    if (!uploaded) {
      throw lastError || new Error(`Failed uploading PDF chunk ${chunkIndex + 1}/${totalChunks}`);
    }

    if (typeof onProgress === 'function') {
      const percent = Math.round(((chunkIndex + 1) / totalChunks) * 100);
      onProgress(percent, chunkIndex + 1, totalChunks);
    }
  }

  const payload = {
    uploadId,
    totalChunks,
    fileName: file.name,
    ...(catalogId ? { catalogId } : {}),
    ...metadata,
    ...(extractedText ? { extractedText } : {}),
  };

  return api.post('/pdf-catalog/admin/complete-upload', payload);
};

export const shouldUseChunkedUpload = (file) => Boolean(file && file.size > DIRECT_UPLOAD_THRESHOLD);
