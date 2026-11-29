import React, { useState, useEffect } from 'react';
import { Wallet as WalletIcon, ArrowUpRight, ArrowDownLeft, Clock, CheckCircle2, XCircle, Calculator, Building2, AlertCircle, Info, HelpCircle } from 'lucide-react';
import { useBookingContext } from '../../context/BookingContext';
import { formatMoney } from '../../utils/money';
import { formatDateTimeVN } from '../../utils/time';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { WalletTxType } from '../../types';

export const WalletPage: React.FC = () => {
  const {
    currentUser,
    getGuideById,
    getWalletByGuideId,
    walletTransactions,
    withdrawals,
    bookings,
    feeRate,
    requestWithdrawal,
  } = useBookingContext();
  const { showToast } = useToast();

  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ledger' | 'withdrawals' | 'simulator'>('ledger');
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);

  const guideId = currentUser?.role === 'guide' ? currentUser.id : 'u-guide-1';
  const guideData = getGuideById(guideId);
  const wallet = getWalletByGuideId(guideId);

  const [amountInput, setAmountInput] = useState('');
  const [bankName, setBankName] = useState(guideData?.profile.bankName || 'Vietcombank – CN Đà Nẵng');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    guideData?.profile.bankAccountNumber || '0041000389214'
  );
  const [bankAccountHolder, setBankAccountHolder] = useState(
    guideData?.profile.bankAccountHolder || 'NGUYEN HUU KHANH'
  );
  const [withdrawError, setWithdrawError] = useState('');

  // Simulator state for BR-13 formula preview
  const [simTotalAmount, setSimTotalAmount] = useState<number>(1000000);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 200);
    return () => clearTimeout(timer);
  }, [guideId]);

  const myTransactions = walletTransactions.filter((t) => t.guideId === guideId);
  const myWithdrawals = withdrawals.filter((w) => w.guideId === guideId);

  // Calculate pending reconciliation from bookings in WAITING_FINAL or WAITING_RECONCILE
  const pendingBookings = bookings.filter(
    (b) =>
      b.guideId === guideId &&
      (b.bookingStatus === 'CONFIRMED' ||
        (b.bookingStatus === 'COMPLETED' && b.paymentStatus !== 'PAID'))
  );

  const handleOpenWithdraw = () => {
    setWithdrawError('');
    setAmountInput(wallet.availableBalance >= 200000 ? String(Math.min(500000, wallet.availableBalance)) : '200000');
    setIsWithdrawModalOpen(true);
  };

  const handleConfirmWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError('');
    const numAmount = Number(amountInput);

    if (!Number.isFinite(numAmount) || numAmount < 200000) {
      setWithdrawError('Số tiền rút tối thiểu là 200.000 ₫.');
      return;
    }
    if (numAmount > wallet.availableBalance) {
      setWithdrawError(
        `Số tiền rút vượt quá số dư khả dụng hiện tại (${formatMoney(wallet.availableBalance)}).`
      );
      return;
    }
    if (!bankName.trim() || !bankAccountNumber.trim() || !bankAccountHolder.trim()) {
      setWithdrawError('Vui lòng điền đầy đủ thông tin tài khoản ngân hàng nhận tiền.');
      return;
    }

    const res = requestWithdrawal(numAmount, {
      bankName: bankName.trim(),
      bankAccountNumber: bankAccountNumber.trim(),
      bankAccountHolder: bankAccountHolder.trim().toUpperCase(),
    });

    if (res.ok) {
      showToast(res.message, 'success');
      setIsWithdrawModalOpen(false);
      setActiveTab('withdrawals');
    } else {
      setWithdrawError(res.message);
      showToast(res.message, 'error');
    }
  };

  const getTxBadge = (type: WalletTxType) => {
    switch (type) {
      case 'SETTLEMENT_ONLINE':
        return {
          label: 'Quyết toán Online 70%',
          cls: 'bg-success-bg text-success border-success-line',
        };
      case 'SETTLEMENT_CASH':
        return {
          label: 'Quyết toán Tiền mặt 70%: ',
          cls: 'bg-surface-soft text-primary-dark border-primary/40',
        };
      case 'CANCEL_COMPENSATION':
        return {
          label: 'Bồi thường hủy muộn: +(Phạt - F)',
          cls: 'bg-warning-bg text-warning border-warning-line',
        };
      case 'DISPUTE_SETTLEMENT':
        return {
          label: 'Phán quyết tranh chấp: +(Cọc - F)',
          cls: 'bg-bg text-ink border-line',
        };
      case 'WITHDRAWAL_PAYOUT':
        return {
          label: 'Rút tiền về ngân hàng',
          cls: 'bg-surface-soft text-ink border-line',
        };
    }
  };

  // Simulator calculations
  const simDeposit = Math.round(simTotalAmount * 0.3);
  const simBalance70 = simTotalAmount - simDeposit;
  const simFee = Math.round(simTotalAmount * feeRate);
  const simOnlineWalletCredit = simTotalAmount - simFee; // +(G - F)
  const simCashWalletCredit = simDeposit - simFee; //

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-36 bg-surface rounded-[12px] border border-line" />
        <div className="h-96 bg-surface rounded-[12px] border border-line" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-label font-bold uppercase tracking-wider text-primary-dark bg-surface-soft px-3 py-1 rounded-full mb-2">
            <WalletIcon className="w-3.5 h-3.5" /> Quản lý Ví & Đối soát
          </span>
          <h1 className=" font-extrabold text-ink text-page">
            Ví Hướng dẫn viên & Lịch sử quyết toán
          </h1>
          <p className="text-body text-muted mt-0.5">
            Theo dõi số dư khả dụng, công thức quyết toán minh bạch và gửi yêu cầu rút tiền về ngân hàng.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={handleOpenWithdraw}
          disabled={wallet.availableBalance < 200000}
          icon={<ArrowUpRight className="w-5 h-5" aria-hidden="true" />}
        >
          Yêu cầu rút tiền (Tối thiểu 200.000 ₫)
        </Button>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="warm-panel bg-surface text-surface rounded-[12px] p-6 shadow-md relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-label font-semibold uppercase tracking-wider text-muted">
              Số dư khả dụng (Có thể rút)
            </span>
            <div className="w-9 h-9 rounded-lg bg-primary-dark/20 flex items-center justify-center text-primary-dark">
              <WalletIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-primary-dark tracking-tight">
            {formatMoney(wallet.availableBalance)}
          </div>
          <p className="text-label text-muted mt-2">
            {wallet.availableBalance >= 200000
              ? 'Đủ điều kiện rút tiền về ngân hàng (≥ 200.000 ₫)'
              : `Cần thêm ${formatMoney(200000 - wallet.availableBalance)} để đạt mức rút tối thiểu 200.000 ₫`}
          </p>
        </div>

        <div className="bg-surface rounded-[12px] border border-line p-6 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-label font-bold uppercase tracking-wider text-muted">
              Đang chờ đối soát / Lệnh rút chờ duyệt
            </span>
            <div className="w-9 h-9 rounded-lg bg-warning-bg flex items-center justify-center text-warning">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-ink">
            {formatMoney(wallet.pendingBalance)}
          </div>
          <p className="text-label text-muted mt-2">
            Đang có <strong>{pendingBookings.length}</strong> chuyến đi chờ tất toán &{' '}
            <strong>{myWithdrawals.filter((w) => w.status === 'PENDING').length}</strong> lệnh rút chờ Admin
          </p>
        </div>

        <div className="bg-surface rounded-[12px] border border-line p-6 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-label font-bold uppercase tracking-wider text-muted">
              Tổng tiền đã rút thành công
            </span>
            <div className="w-9 h-9 rounded-lg bg-success-bg flex items-center justify-center text-success">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-success">
            {formatMoney(wallet.totalWithdrawn)}
          </div>
          <p className="text-label text-muted mt-2">
            Tài khoản nhận: <strong>{bankName}</strong> ({bankAccountNumber})
          </p>
        </div>
      </div>

      {/* Transparent Formula Explanation Banner  */}
      <div className="bg-surface-soft border border-line rounded-[12px] p-5">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-ink shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-label text-ink space-y-1.5 leading-relaxed">
            <div className="font-bold text-caption text-ink">
              Quy tắc quyết toán Ví HDV minh bạch (Tỷ lệ phí sàn hiện hành: {Math.round(feeRate * 100)}%)
            </div>
            <p>
              Giả sử Tổng tiền chuyến đi là <strong>G</strong>, Tiền cọc 30% sàn đã thu hộ là{' '}
              <strong>D = 30% × G</strong>, và Phí dịch vụ nền tảng là{' '}
              <strong>F = G × {Math.round(feeRate * 100)}%</strong>:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <div className="bg-surface p-3 rounded-lg border border-line">
                <div className="font-bold text-success">
                  1. Khách trả 70% cuối qua cổng ONLINE
                </div>
                <div className="mt-1">
                  Khách thanh toán 100% trực tuyến Hệ thống khấu trừ phí sàn{' '}
                  <strong>Cộng doanh thu vào ví HDV</strong>.
                </div>
              </div>
              <div className="bg-surface p-3 rounded-lg border border-line">
                <div className="font-bold text-primary-dark">
                  2. Khách trả 70% cuối bằng TIỀN MẶT cho HDV
                </div>
                <div className="mt-1">
                  HDV đã cầm trực tiếp 70% tiền mặt Sàn lấy cọc 30% (D) trừ phí sàn F{' '}
                  <strong>Cộng phần dư vào ví HDV: </strong>. Tổng thực nhận vẫn đúng bằng{' '}
                  <strong>G - F</strong>!
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`px-4 py-2 rounded-[10px] text-caption font-bold transition-all cursor-pointer ${
            activeTab === 'ledger'
              ? 'bg-accent text-surface shadow-xs'
              : 'bg-surface text-muted hover:bg-bg/60 border border-line'
          }`}
        >
          Sổ cái biến động số dư ({myTransactions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('withdrawals')}
          className={`px-4 py-2 rounded-[10px] text-caption font-bold transition-all cursor-pointer ${
            activeTab === 'withdrawals'
              ? 'bg-accent text-surface shadow-xs'
              : 'bg-surface text-muted hover:bg-bg/60 border border-line'
          }`}
        >
          Lịch sử yêu cầu rút tiền ({myWithdrawals.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('simulator')}
          className={`px-4 py-2 rounded-[10px] text-caption font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'simulator'
              ? 'bg-accent text-surface shadow-xs'
              : 'bg-surface text-muted hover:bg-bg/60 border border-line'
          }`}
        >
          <Calculator className="w-5 h-5" aria-hidden="true" /> Bảng tính thử doanh thu HDV
        </button>
      </div>

      {/* Tab 1: Ledger */}
      {activeTab === 'ledger' && (
        <div className="bg-surface rounded-[12px] border border-line shadow-xs overflow-hidden">
          {myTransactions.length === 0 ? (
            <div className="p-12 text-center">
              <WalletIcon className="w-10 h-10 text-muted mx-auto mb-3" />
              <h3 className=" font-bold text-ink text-card">Chưa có biến động số dư nào</h3>
              <p className="text-body text-muted mt-1">
                Khi hoàn thành chuyến đi hoặc nhận tiền bồi thường hủy lịch, giao dịch sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-soft border-b border-line text-label font-bold uppercase tracking-wider text-muted">
                    <th className="py-3.5 px-4">Mã GD / Thời gian</th>
                    <th className="py-3.5 px-4">Phân loại nghiệp vụ</th>
                    <th className="py-3.5 px-4">Nội dung & Công thức đối soát</th>
                    <th className="py-3.5 px-4 text-right">Biến động</th>
                    <th className="py-3.5 px-4 text-right">Số dư sau GD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] text-caption">
                  {myTransactions.map((tx) => {
                    const badge = getTxBadge(tx.type);
                    const isPositive = tx.amount >= 0;
                    return (
                      <tr key={tx.id} className="hover:bg-surface-soft/60 transition-colors">
                        <td className="py-4 px-4 align-top whitespace-nowrap">
                          <div className="font-bold text-ink">{tx.id}</div>
                          <div className="text-label text-muted mt-0.5">
                            {formatDateTimeVN(tx.createdAt)}
                          </div>
                          {tx.bookingId && (
                            <span className="inline-block mt-1 text-label font-semibold px-2 py-0.5 rounded bg-surface-soft text-ink">
                              Đơn: {tx.bookingId}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 align-top">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-semibold border ${badge.cls}`}
                          >
                            {isPositive ? (
                              <ArrowDownLeft className="w-5 h-5" aria-hidden="true" />
                            ) : (
                              <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
                            )}
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-4 px-4 align-top">
                          <div className="font-medium text-ink">{tx.description}</div>
                          {tx.formulaNote && (
                            <div className="text-label text-muted bg-bg/50 border border-line rounded-lg px-2.5 py-1.5 mt-1.5 font-mono">
                              Công thức: {tx.formulaNote}
                            </div>
                          )}
                        </td>
                        <td
                          className={`py-4 px-4 align-top text-right font-extrabold whitespace-nowrap ${
                            isPositive ? 'text-success' : 'text-danger'
                          }`}
                        >
                          {isPositive ? `+${formatMoney(tx.amount)}` : formatMoney(tx.amount)}
                        </td>
                        <td className="py-4 px-4 align-top text-right font-bold text-ink whitespace-nowrap">
                          {formatMoney(tx.balanceAfter)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Withdrawals */}
      {activeTab === 'withdrawals' && (
        <div className="bg-surface rounded-[12px] border border-line shadow-xs overflow-hidden">
          {myWithdrawals.length === 0 ? (
            <div className="p-12 text-center">
              <Building2 className="w-10 h-10 text-muted mx-auto mb-3" aria-hidden="true" />
              <h3 className=" font-bold text-ink text-card">Chưa có yêu cầu rút tiền nào</h3>
              <p className="text-body text-muted mt-1 mb-4">
                Bạn có thể gửi yêu cầu rút tiền về tài khoản ngân hàng khi số dư khả dụng đạt từ 200.000 ₫.
              </p>
              <Button
                variant="primary"
                onClick={handleOpenWithdraw}
                disabled={wallet.availableBalance < 200000}
              >
                Tạo lệnh rút tiền ngay
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-soft border-b border-line text-label font-bold uppercase tracking-wider text-muted">
                    <th className="py-3.5 px-4">Mã lệnh / Ngày tạo</th>
                    <th className="py-3.5 px-4">Ngân hàng thụ hưởng</th>
                    <th className="py-3.5 px-4 text-right">Số tiền rút</th>
                    <th className="py-3.5 px-4">Trạng thái</th>
                    <th className="py-3.5 px-4">Mã tham chiếu / Ghi chú Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] text-caption">
                  {myWithdrawals.map((wd) => (
                    <tr key={wd.id} className="hover:bg-surface-soft/60 transition-colors">
                      <td className="py-4 px-4 align-top">
                        <div className="font-bold text-ink">{wd.id}</div>
                        <div className="text-label text-muted mt-0.5">
                          {formatDateTimeVN(wd.createdAt)}
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="font-bold text-ink">{wd.bankName}</div>
                        <div className="text-label text-muted">
                          STK: <strong>{wd.bankAccountNumber}</strong> • {wd.bankAccountHolder}
                        </div>
                      </td>
                      <td className="py-4 px-4 align-top text-right font-extrabold text-ink">
                        {formatMoney(wd.amount)}
                      </td>
                      <td className="py-4 px-4 align-top">
                        {wd.status === 'PENDING' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-bold bg-warning-bg text-warning border border-warning-line">
                            <Clock className="w-5 h-5" aria-hidden="true" /> Chờ Admin duyệt
                          </span>
                        )}
                        {wd.status === 'APPROVED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-bold bg-success-bg text-success border border-success-line">
                            <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> Đã chuyển khoản
                          </span>
                        )}
                        {wd.status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-label font-bold bg-danger-bg text-danger border border-danger-line">
                            <XCircle className="w-5 h-5" aria-hidden="true" /> Từ chối (Đã hoàn ví)
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top text-label text-muted">
                        {wd.transactionRef && (
                          <div className="font-mono font-bold text-success mb-1">
                            UNC: {wd.transactionRef}
                          </div>
                        )}
                        <div>{wd.adminNote || 'Đang trong hàng đợi đối soát ngân hàng'}</div>
                        {wd.processedAt && (
                          <div className="text-label text-muted mt-0.5">
                            Xử lý lúc: {formatDateTimeVN(wd.processedAt)}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Simulator */}
      {activeTab === 'simulator' && (
        <div className="bg-surface rounded-[12px] border border-line p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
            <div>
              <h3 className=" font-extrabold text-ink text-card">
                Mô phỏng đối soát doanh thu chuyến đi
              </h3>
              <p className="text-label text-muted">
                Nhập tổng giá trị đơn đặt lịch để so sánh dòng tiền giữa Thanh toán Online và Tiền mặt.
              </p>
            </div>
            <div className="w-full sm:w-64">
              <label className="block text-label font-bold text-ink mb-1">
                Tổng giá trị đơn G (VNĐ)
              </label>
              <input
                type="number"
                min={80000}
                step={50000}
                value={simTotalAmount}
                onChange={(e) => setSimTotalAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2 rounded-[10px] border border-line text-caption font-bold text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Case A: Online */}
            <div className="rounded-[12px] border-2 border-success/30 bg-success-bg/30 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-label font-extrabold uppercase tracking-wider px-2.5 py-1 rounded bg-success-bg text-success">
                  Phương án A: Khách trả 70% cuối ONLINE
                </span>
              </div>
              <div className="space-y-2 text-caption">
                <div className="flex justify-between">
                  <span className="text-muted">1. Khách đặt cọc 30%:</span>
                  <span className="font-bold text-ink">{formatMoney(simDeposit)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">2. Khách trả nốt 70% Online cho Sàn:</span>
                  <span className="font-bold text-ink">{formatMoney(simBalance70)}</span>
                </div>
                <div className="flex justify-between text-danger">
                  <span>3. Khấu trừ phí nền tảng F ({Math.round(feeRate * 100)}% × G):</span>
                  <span className="font-bold">-{formatMoney(simFee)}</span>
                </div>
                <div className="pt-2 border-t border-success-line flex justify-between items-center">
                  <span className="font-bold text-success">Cộng vào Ví HDV:</span>
                  <span className="text-lg font-extrabold text-success">
                    +{formatMoney(simOnlineWalletCredit)}
                  </span>
                </div>
                <div className="text-label text-muted pt-1">
                  Tổng thực nhận của HDV: <strong>{formatMoney(simOnlineWalletCredit)}</strong> (100% nằm trong Ví)
                </div>
              </div>
            </div>

            {/* Case B: Cash */}
            <div className="rounded-[12px] border-2 border-primary/50 bg-surface-soft/30 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-label font-extrabold uppercase tracking-wider px-2.5 py-1 rounded bg-surface-soft text-primary-dark">
                  Phương án B: Khách trả 70% cuối TIỀN MẶT
                </span>
              </div>
              <div className="space-y-2 text-caption">
                <div className="flex justify-between">
                  <span className="text-muted">1. Khách đặt cọc 30%:</span>
                  <span className="font-bold text-ink">{formatMoney(simDeposit)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">2. HDV thu trực tiếp 70% Tiền mặt:</span>
                  <span className="font-bold text-primary-dark">+{formatMoney(simBalance70)} (Tiền mặt)</span>
                </div>
                <div className="flex justify-between text-danger">
                  <span>3. Sàn khấu trừ phí F ({Math.round(feeRate * 100)}% × G) từ cọc D:</span>
                  <span className="font-bold">-{formatMoney(simFee)}</span>
                </div>
                <div className="pt-2 border-t border-primary/40 flex justify-between items-center">
                  <span className="font-bold text-primary-dark">Cộng phần dư vào Ví HDV :</span>
                  <span className="text-lg font-extrabold text-primary-dark">
                    +{formatMoney(simCashWalletCredit)}
                  </span>
                </div>
                <div className="text-label text-muted pt-1">
                  Tổng thực nhận của HDV: {formatMoney(simBalance70)} (tiền mặt) +{' '}
                  {formatMoney(simCashWalletCredit)} (ví) ={' '}
                  <strong>{formatMoney(simBalance70 + simCashWalletCredit)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Withdraw Confirmation Modal */}
      <Modal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        title="Tạo yêu cầu rút tiền về ngân hàng "
      >
        <form onSubmit={handleConfirmWithdraw} className="space-y-4">
          <div className="bg-bg/70 border border-line rounded-[10px] p-3.5 flex items-center justify-between">
            <div>
              <div className="text-label text-muted">Số dư khả dụng hiện tại</div>
              <div className="text-lg font-extrabold text-ink">
                {formatMoney(wallet.availableBalance)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAmountInput(String(wallet.availableBalance))}
              className="px-3 py-1.5 rounded-lg bg-accent text-surface text-label font-bold hover:bg-accent-hover cursor-pointer"
            >
              Rút tối đa
            </button>
          </div>

          <Input
            label="Số tiền muốn rút (VNĐ) *"
            type="number"
            min={200000}
            max={wallet.availableBalance}
            step={50000}
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            helperText="Tối thiểu 200.000 ₫ / lần."
            required
          />

          <Input
            label="Tên ngân hàng & Chi nhánh *"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            placeholder="VD: Vietcombank – CN Đà Nẵng"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Số tài khoản *"
              value={bankAccountNumber}
              onChange={(e) => setBankAccountNumber(e.target.value)}
              placeholder="VD: 0041000389214"
              required
            />
            <Input
              label="Chủ tài khoản (In hoa không dấu) *"
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value.toUpperCase())}
              placeholder="VD: NGUYEN HUU KHANH"
              required
            />
          </div>

          {withdrawError && (
            <div className="p-3 rounded-[10px] bg-danger-bg border border-danger-line text-label font-semibold text-danger flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{withdrawError}</span>
            </div>
          )}

          <div className="bg-warning-bg border border-warning-line rounded-[10px] p-3 text-label text-warning flex items-start gap-2">
            <HelpCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Sau khi gửi yêu cầu, số tiền sẽ tạm khóa khỏi Số dư khả dụng để chờ Admin đối soát và chuyển khoản . Nếu lệnh bị từ chối, tiền sẽ được hoàn lại 100% vào ví của bạn.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsWithdrawModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary">
              Xác nhận rút {formatMoney(Number(amountInput) || 0)}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
