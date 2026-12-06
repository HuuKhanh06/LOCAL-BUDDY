import { isDemoMode } from './runtimeMode';

export type StorageBucketName = 'kyc-documents' | 'complaint-evidences' | 'avatars';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // Giới hạn an toàn 5 MB / tệp
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
];

export async function uploadDemoFile(
  _bucket: StorageBucketName,
  file: File
): Promise<{ ok: boolean; url: string; message: string }> {
  // Kiểm tra bảo mật định dạng & dung lượng tệp tải lên (Giai đoạn 6.4)
  if (!isDemoMode) return { ok: false, url: '', message: 'UPLOAD_UNAVAILABLE' };
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      url: '',
      message: `Tệp "${file.name}" vượt quá dung lượng tối đa 5 MB. Vui lòng chọn tệp nhẹ hơn.`,
    };
  }
  if (file.type && !ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      ok: false,
      url: '',
      message: `Định dạng tệp "${file.type}" không được hỗ trợ. Chỉ chấp nhận ảnh (JPG, PNG, WEBP) hoặc PDF.`,
    };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        ok: true,
        url: typeof reader.result === 'string' ? reader.result : URL.createObjectURL(file),
        message: `Đã đính kèm tệp "${file.name}" thành công.`,
      });
    };
    reader.onerror = () => {
      resolve({
        ok: false,
        url: '',
        message: `Không thể đọc tệp "${file.name}".`,
      });
    };
    reader.readAsDataURL(file);
  });
}
