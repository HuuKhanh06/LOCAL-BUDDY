// pages/admin/KycReviewPage.tsx
// Chuẩn thiết kế tokens: var(--primary), var(--ink), var(--line), var(--primary)

import React, { useState, useEffect } from 'react';
import { ShieldCheck, Clock, CheckCircle2, XCircle, Eye, FileText, Building2, MapPin, Languages, AlertCircle } from 'lucide-react';
import { useBookingContext } from '../../context/BookingContext';
import { formatMoney } from '../../utils/money';
import { formatDateTimeVN } from '../../utils/time';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { KycRecord, KycStatus } from '../../types';

export const KycReviewPage: React.FC = () => {
  const { kycRecords, getGuideById, approveKyc, rejectKyc } = useBookingContext();
  const { showToast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'ALL' | KycStatus>('ALL');
  const [selectedRecord, setSelectedRecord] = useState<KycRecord | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [noteError, setNoteError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 200);
    return () => clearTimeout(timer);
  }, []);

  const filteredRecords = kycRecords.filter((rec) =>
    filterStatus === 'ALL' ? true : rec.status === filterStatus
  );

  const pendingCount = kycRecords.filter((r) => r.status === 'PENDING').length;
  const approvedCount = kycRecords.filter((r) => r.status === 'APPROVED').length;
  const rejectedCount = kycRecords.filter((r) => r.status === 'REJECTED').length;

  const handleOpenInspect = (rec: KycRecord) => {
    setSelectedRecord(rec);
    setReviewNote(rec.reviewNote || '');
    setNoteError('');
  };

  const handleApprove = (guideId: string) => {
    const note = reviewNote.trim() || 'Đã đối chiếu CCCD gắn chip và Thẻ HDV/Chứng chỉ hợp lệ tại Đà Nẵng.';
    approveKyc(guideId, note);
    showToast('Đã phê duyệt hồ sơ KYC! Hướng dẫn viên đã được mở khóa hiển thị công khai .', 'success');
    setSelectedRecord(null);
  };

  const handleReject = (guideId: string) => {
    if (!reviewNote.trim()) {
      setNoteError('Bắt buộc nhập lý do từ chối cụ thể để Hướng dẫn viên biết và bổ sung lại hồ sơ.');
      return;
    }
    rejectKyc(guideId, reviewNote.trim());
    showToast('Đã từ chối hồ sơ KYC và gửi thông báo yêu cầu bổ sung cho HDV.', 'info');
    setSelectedRecord(null);
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 bg-surface rounded-2xl border border-line" />
        <div className="h-96 bg-surface rounded-2xl border border-line" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-label font-bold uppercase tracking-wider text-primary-dark bg-surface-soft border border-line px-3 py-1 rounded-full mb-2">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" /> Thẩm định Định danh HDV
          </span>
          <h1 className=" font-extrabold text-ink text-page">
            Duyệt hồ sơ KYC Hướng dẫn viên
          </h1>
          <p className="text-body text-muted mt-0.5">
            Kiểm tra CCCD, Thẻ HDV/Chứng chỉ ngoại ngữ và tài khoản ngân hàng trước khi cấp quyền nhận khách .
          </p>
        </div>

        {/* Summary Counters */}
        <div className="flex items-center gap-2">
          <span className="px-3 py-1.5 rounded-xl bg-warning-bg border border-warning-line text-label font-bold text-warning">
            Chờ duyệt: {pendingCount}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-success-bg border border-success-line text-label font-bold text-success">
            Đã duyệt: {approvedCount}
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-danger-bg border border-danger-line text-label font-bold text-danger">
            Từ chối: {rejectedCount}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'ALL', label: `Tất cả hồ sơ (${kycRecords.length})` },
            { key: 'PENDING', label: `Chờ thẩm định (${pendingCount})` },
            { key: 'APPROVED', label: `Đã phê duyệt (${approvedCount})` },
            { key: 'REJECTED', label: `Đã từ chối (${rejectedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterStatus(tab.key)}
            className={`px-4 py-2 rounded-xl text-label font-bold transition-all cursor-pointer ${
              filterStatus === tab.key
                ? 'bg-primary text-surface shadow-xs'
                : 'bg-surface text-muted hover:bg-surface-soft border border-line'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-surface rounded-2xl border border-line shadow-xs overflow-hidden">
        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldCheck className="w-10 h-10 text-muted mx-auto mb-3" aria-hidden="true" />
            <h3 className=" font-bold text-ink text-card">
              Không có hồ sơ KYC nào trong trạng thái này
            </h3>
            <p className="text-body text-muted mt-1">
              Hãy chuyển bộ lọc sang "Tất cả hồ sơ" để xem toàn bộ danh sách Hướng dẫn viên.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-soft border-b border-line text-label font-bold uppercase tracking-wider text-muted">
                  <th className="py-3.5 px-4">Hướng dẫn viên</th>
                  <th className="py-3.5 px-4">Số CCCD & Ngân hàng</th>
                  <th className="py-3.5 px-4">Chuyên môn & Khu vực</th>
                  <th className="py-3.5 px-4">Tài liệu đính kèm</th>
                  <th className="py-3.5 px-4">Trạng thái KYC</th>
                  <th className="py-3.5 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-caption">
                {filteredRecords.map((rec) => {
                  const guideData = getGuideById(rec.guideId);
                  return (
                    <tr key={rec.id} className="hover:bg-surface-soft/50 transition-colors">
                      <td className="py-4 px-4 align-top">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              guideData?.profile.avatarUrl ||
                              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120'
                            }
                            alt={guideData?.user.fullName}
                            className="w-10 h-10 rounded-full object-cover border border-line"
                          />
                          <div>
                            <div className="font-extrabold text-ink">
                              {guideData?.user.fullName || rec.guideId}
                            </div>
                            <div className="text-label text-muted">
                              {guideData?.user.email} • {guideData?.user.phone}
                            </div>
                            <div className="text-label text-muted mt-0.5">
                              Nộp lúc: {formatDateTimeVN(rec.submittedAt)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="font-mono font-bold text-ink">
                          CCCD: {rec.idNumber}
                        </div>
                        <div className="text-label text-muted mt-1">
                          {rec.bankName} • <strong>{rec.bankAccountNumber}</strong>
                        </div>
                        <div className="text-label text-muted">{rec.bankAccountHolder}</div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        {guideData && (
                          <div className="space-y-1 text-label">
                            <div className="font-bold text-primary-dark">
                              {formatMoney(guideData.profile.hourlyRate)} / giờ •{' '}
                              {guideData.profile.yearsExperience} năm KN
                            </div>
                            <div className="text-muted flex items-center gap-1">
                              <MapPin className="w-5 h-5 shrink-0" aria-hidden="true" />
                              <span className="truncate max-w-[180px]">
                                {guideData.profile.areas.join(', ')}
                              </span>
                            </div>
                            <div className="text-muted flex items-center gap-1">
                              <Languages className="w-5 h-5 shrink-0" aria-hidden="true" />
                              <span>{guideData.profile.languages.join(', ')}</span>
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          {rec.documents.map((doc) => (
                            <span
                              key={doc.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-soft text-ink text-label font-medium border border-line"
                            >
                              <FileText className="w-5 h-5 text-primary-dark" aria-hidden="true" />
                              {doc.docType === 'CCCD_FRONT'
                                ? 'CCCD Trước'
                                : doc.docType === 'CCCD_BACK'
                                ? 'CCCD Sau'
                                : doc.docType === 'GUIDE_CARD'
                                ? 'Thẻ HDV'
                                : 'Chứng chỉ NN'}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        {rec.status === 'PENDING' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-bold bg-warning-bg text-warning border border-warning-line">
                            <Clock className="w-5 h-5" aria-hidden="true" /> Chờ thẩm định
                          </span>
                        )}
                        {rec.status === 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-bold bg-success-bg text-success border border-success-line">
                            <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> Đã phê duyệt
                          </span>
                        )}
                        {rec.status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-bold bg-danger-bg text-danger border border-danger-line">
                            <XCircle className="w-5 h-5" aria-hidden="true" /> Đã từ chối
                          </span>
                        )}
                        {rec.reviewNote && (
                          <div className="text-label text-muted mt-1 max-w-[200px] line-clamp-2">
                            Ghi chú: {rec.reviewNote}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top text-right whitespace-nowrap">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenInspect(rec)}
                          icon={<Eye className="w-5 h-5" aria-hidden="true" />}
                        >
                          Xem & Thẩm định
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect & Approve/Reject Modal */}
      {selectedRecord && (
        <Modal
          isOpen={!!selectedRecord}
          onClose={() => setSelectedRecord(null)}
          title={`Thẩm định Hồ sơ KYC: ${
            getGuideById(selectedRecord.guideId)?.user.fullName || selectedRecord.guideId
          }`}
          size="lg"
        >
          <div className="space-y-5">
            {/* HDV Info Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-soft border border-line rounded-xl p-4 text-label">
              <div className="space-y-1">
                <div className="text-muted">Họ tên & Số CCCD định danh:</div>
                <div className="font-extrabold text-caption text-ink">
                  {getGuideById(selectedRecord.guideId)?.user.fullName} — CCCD:{' '}
                  {selectedRecord.idNumber}
                </div>
                <div className="text-muted">
                  Đơn giá niêm yết:{' '}
                  <strong>
                    {formatMoney(getGuideById(selectedRecord.guideId)?.profile.hourlyRate || 0)} / giờ
                  </strong>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-muted flex items-center gap-1">
                  <Building2 className="w-5 h-5" aria-hidden="true" /> Tài khoản nhận đối soát:
                </div>
                <div className="font-bold text-ink">{selectedRecord.bankName}</div>
                <div className="font-mono text-primary-dark font-bold">
                  STK: {selectedRecord.bankAccountNumber} ({selectedRecord.bankAccountHolder})
                </div>
              </div>
            </div>

            {/* Document Gallery */}
            <div>
              <h4 className="text-label font-extrabold uppercase tracking-wider text-muted mb-2.5">
                Tài liệu định danh đính kèm ({selectedRecord.documents.length} tệp)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedRecord.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="border border-line rounded-xl overflow-hidden bg-surface"
                  >
                    <div className="px-3 py-2 bg-surface-soft border-b border-line flex items-center justify-between text-label font-bold text-ink">
                      <span>{doc.name}</span>
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary-dark hover:underline"
                      >
                        Mở ảnh gốc
                      </a>
                    </div>
                    <img
                      src={doc.url}
                      alt={doc.name}
                      className="w-full h-40 object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Admin Note Input */}
            <div>
              <label className="block text-label font-bold text-ink mb-1.5">
                Nhận xét thẩm định / Lý do từ chối (Bắt buộc nếu Từ chối) *
              </label>
              <textarea
                rows={3}
                value={reviewNote}
                onChange={(e) => {
                  setReviewNote(e.target.value);
                  if (noteError) setNoteError('');
                }}
                placeholder="Nhập ghi chú đối chiếu giấy tờ hoặc lý do yêu cầu HDV bổ sung..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-line text-caption text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {noteError && (
                <p className="mt-1.5 text-label font-semibold text-danger flex items-center gap-1">
                  <AlertCircle className="w-5 h-5" aria-hidden="true" /> {noteError}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-line">
              <Button variant="outline" onClick={() => setSelectedRecord(null)}>
                Đóng
              </Button>
              <Button
                variant="danger"
                onClick={() => handleReject(selectedRecord.guideId)}
                icon={<XCircle className="w-5 h-5" aria-hidden="true" />}
              >
                Từ chối & Yêu cầu bổ sung
              </Button>
              <Button
                variant="primary"
                onClick={() => handleApprove(selectedRecord.guideId)}
                icon={<CheckCircle2 className="w-5 h-5" aria-hidden="true" />}
              >
                Phê duyệt KYC & Cấp quyền nhận khách
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
