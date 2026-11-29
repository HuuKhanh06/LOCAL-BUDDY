// pages/public/NotFoundPage.tsx (Trang 404 — Đường dẫn không tồn tại)
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, Home, Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full bg-surface border border-line rounded-[24px] p-8 shadow-sm text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-bg text-primary-dark border border-line flex items-center justify-center mx-auto">
          <Compass className="w-8 h-8" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3.5 py-1 rounded-full bg-bg text-primary-dark border border-line text-label font-bold uppercase tracking-wider">
            Mã lỗi 404 • Lạc đường rồi!
          </span>
          <h1 className="  font-extrabold text-ink text-page">
            Không tìm thấy trang bạn yêu cầu
          </h1>
          <p className="text-body text-muted leading-relaxed">
            Đường dẫn này không tồn tại hoặc đã được di chuyển. Hãy để các Hướng dẫn viên bản xứ Đà Nẵng đưa bạn quay lại lộ trình chính nhé!
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Button
            variant="primary"
            icon={<Search className="w-5 h-5" aria-hidden="true" />}
            onClick={() => navigate('/guides')}
          >
            Tìm Hướng dẫn viên Đà Nẵng
          </Button>
          <Button variant="secondary" icon={<Home className="w-5 h-5" aria-hidden="true" />} onClick={() => navigate('/')}>
            Quay về Trang chủ
          </Button>
        </div>
      </div>
    </div>
  );
};
