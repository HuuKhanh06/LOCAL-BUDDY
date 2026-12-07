import { isDemoMode, isSupabaseV3Mode } from '../../lib/runtimeMode';
import { RatingStars } from '../../components/common/RatingStars';
// pages/public/HomePage.tsx
// Trang chủ: bảng màu và bố cục theo ảnh tham chiếu; giữ bộ lọc hiện có.

import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, MapPin, Calendar, Clock, ArrowRight, ChevronDown, ShieldCheck } from 'lucide-react';
import { useBookingContext } from '../../context/BookingContext';
import { GuideCard } from '../../components/common/GuideCard';
import { DANANG_AREAS } from '../../data/mockData';
import { formatDate, isBookableSlot } from '../../utils/time';
import { Logo } from '../../components/common/Logo';

interface DestinationCardItem {
  id: string;
  destination: string;
  headline: string;
  desc: string;
  image: string;
  areaParam: string;
}

const DESTINATION_CARDS: DestinationCardItem[] = [
  {
    id: 'dest-1',
    destination: 'Bán đảo Sơn Trà',
    headline: 'Trekking hoang sơ & Voọc chà vá',
    desc: 'Bạn đến Sơn Trà và tự hỏi nên làm gì? Hướng dẫn viên bản xứ sẽ dẫn bạn trekking đường rừng nguyên sinh, ngắm bầy Voọc chà vá chân nâu và đón hoàng hôn Đỉnh Bàn Cờ.',
    image: `${import.meta.env.BASE_URL}destinations/son-tra.webp`,
    areaParam: 'Sơn Trà',
  },
  {
    id: 'dest-2',
    destination: 'Cầu Rồng & Sông Hàn',
    headline: 'Ẩm thực đêm & Sông Hàn lung linh',
    desc: 'Bạn đến Đà Nẵng và tìm kiếm hương vị bản địa? Hướng dẫn viên sẽ cùng bạn lùng sục ngõ chợ Cồn thưởng thức mì Quảng, bánh xèo tôm nhảy và xem Rồng phun lửa.',
    image: `${import.meta.env.BASE_URL}destinations/dragon-bridge.webp`,
    areaParam: 'Hải Châu',
  },
  {
    id: 'dest-3',
    destination: 'Bãi biển Mỹ Khê',
    headline: 'Bình minh biển & Thúng chai Mân Thái',
    desc: 'Dạo bờ cát sớm mai cùng ngư dân kéo lưới thúng chai, chèo SUP đón ánh mặt trời vịnh biển và thưởng thức hải sản tươi rói chuẩn giá người địa phương.',
    image: `${import.meta.env.BASE_URL}destinations/coracles.webp`,
    areaParam: 'Ngũ Hành Sơn',
  },
  {
    id: 'dest-4',
    destination: 'Ngũ Hành Sơn & Non Nước',
    headline: 'Huyền tích động cổ & Làng đá truyền thống',
    desc: 'Khám phá huyền tích Phật giáo trong các hang động kỳ ảo tại Động Huyền Không, viếng Chùa Linh Ứng non nước và chiêm ngưỡng nghề điêu khắc đá truyền thống.',
    image: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=800&auto=format&fit=crop&q=85',
    areaParam: 'Ngũ Hành Sơn',
  },
  {
    id: 'dest-5',
    destination: 'Bà Nà Hills & Cầu Vàng',
    headline: 'Cầu Vàng mây phủ & Làng Pháp',
    desc: 'Trải nghiệm cáp treo kỷ lục ngắm trọn thung lũng xanh mướt, dạo bước trên Cầu Vàng giữa biển mây bồng bềnh và lắng nghe những tích truyện xứ Đà cùng Hướng dẫn viên.',
    image: `${import.meta.env.BASE_URL}destinations/golden-bridge.webp`,
    areaParam: 'Hải Châu',
  },
  {
    id: 'dest-6',
    destination: 'Phố cổ Hội An & Rừng dừa',
    headline: 'Đèn lồng sông Hoài & Chèo thúng',
    desc: 'Thả đèn hoa đăng lung linh dòng sông Hoài, ngồi thuyền thúng len lỏi giữa rừng dừa Bảy Mẫu và thưởng thức món cao lầu, bánh bao bánh vạc trứ danh.',
    image: `${import.meta.env.BASE_URL}destinations/hoi-an.webp`,
    areaParam: 'Ngũ Hành Sơn',
  },
];

interface NumberedTourItem {
  id: string;
  title: string;
  shortTitle: string;
  desc: string;
  image: string;
  param: string;
}

const NUMBERED_TOURS: NumberedTourItem[] = [
  {
    id: 'tour-1',
    title: 'Ẩm thực Chợ Cồn & Phố đêm',
    shortTitle: 'Chợ Cồn & Ẩm thực đêm',
    desc: 'Chợ Cồn là thiên đường ẩm thực đường phố lừng danh Đà thành. Hướng dẫn viên dẫn bạn thưởng thức mì Quảng ếch, bánh xèo tôm nhảy và ốc hút cay nồng chuẩn vị bản xứ.',
    image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=85',
    param: 'Ẩm thực bản địa',
  },
  {
    id: 'tour-2',
    title: 'Hải sản Biển Mỹ Khê & Làng chài Mân Thái',
    shortTitle: 'Hải sản Biển Mỹ Khê',
    desc: 'Đà Nẵng là thiên đường hải sản tươi sống phong vị miền Trung. Cùng hướng dẫn viên đón thuyền thúng cập bến sớm mai, thưởng thức ghẹ hấp sả, mực nướng sa tế và chip chip xào lá quế.',
    image: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=800&auto=format&fit=crop&q=85',
    param: 'Ẩm thực bản địa',
  },
  {
    id: 'tour-3',
    title: 'Bán đảo Sơn Trà & Đỉnh Bàn Cờ',
    shortTitle: 'Bán đảo Sơn Trà',
    desc: 'Trekking qua tán rừng nguyên sinh ngắm loài linh trưởng Voọc chà vá chân nâu quý hiếm. Dừng chân tại Đỉnh Bàn Cờ uống trà ngắm trọn toàn cảnh vịnh biển Đà Nẵng từ trên cao.',
    image: `${import.meta.env.BASE_URL}destinations/son-tra.webp`,
    param: 'Thiên nhiên & Trekking Sơn Trà',
  },
  {
    id: 'tour-4',
    title: 'Cầu Rồng, Cầu Tình Yêu & Sông Hàn về đêm',
    shortTitle: 'Cầu Rồng & Sông Hàn',
    desc: 'Thưởng ngoạn màn trình diễn Rồng phun lửa và phun nước độc đáo vào cuối tuần. Tận hưởng gió mát trên du thuyền sông Hàn và hòa mình vào nhịp sống sôi động của phố đi bộ Bạch Đằng.',
    image: `${import.meta.env.BASE_URL}destinations/dragon-bridge.webp`,
    param: 'Khám phá Đà Nẵng về đêm',
  },
  {
    id: 'tour-5',
    title: 'Làng đá Non Nước & Ngũ Hành Sơn',
    shortTitle: 'Ngũ Hành Sơn & Non Nước',
    desc: 'Chiêm ngưỡng kiệt tác điêu khắc đá mỹ nghệ Non Nước truyền thống, chinh phục các ngọn Kim, Mộc, Thủy, Hỏa, Thổ và khám phá sự huyền bí trong Động Huyền Không cổ kính.',
    image: 'https://images.unsplash.com/photo-1528127269322-539801943592?w=800&auto=format&fit=crop&q=85',
    param: 'Nhiếp ảnh & Check-in',
  },
];

interface ExperienceItem {
  id: string;
  title: string;
  desc: string;
  icon: React.ReactNode;
  image: string;
  param: string;
  tag: string;
}

const EXPERIENCES: ExperienceItem[] = [
  {
    id: 'exp-1',
    title: 'Ẩm thực đêm & Chợ Cồn',
    desc: 'Mì Quảng ếch, bánh xèo tôm nhảy, hải sản Sơn Trà chuẩn vị người bản xứ.',
    icon: '',
    image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=85',
    param: 'Ẩm thực bản địa',
    tag: 'Đặc sản xứ Quảng',
  },
  {
    id: 'exp-2',
    title: 'Cầu Rồng & Sông Hàn về đêm',
    desc: 'Xem Rồng phun lửa, du thuyền sông Hàn và ngắm hoàng hôn vịnh biển.',
    icon: '',
    image: `${import.meta.env.BASE_URL}destinations/dragon-bridge.webp`,
    param: 'Khám phá Đà Nẵng về đêm',
    tag: 'Phố đêm sông Hàn',
  },
  {
    id: 'exp-3',
    title: 'Sơn Trà & Bán đảo hoang sơ',
    desc: 'Trekking ngắm Voọc chà vá chân nâu, Đỉnh Bàn Cờ và Chùa Linh Ứng.',
    icon: '',
    image: `${import.meta.env.BASE_URL}destinations/son-tra.webp`,
    param: 'Thiên nhiên & Trekking Sơn Trà',
    tag: 'Rừng & Voọc chà vá',
  },
  {
    id: 'exp-4',
    title: 'Nhiếp ảnh & Check-in di sản',
    desc: 'Những góc máy tại Cầu Vàng, Làng đá Non Nước và Ngũ Hành Sơn.',
    icon: '',
    image: `${import.meta.env.BASE_URL}destinations/golden-bridge.webp`,
    param: 'Nhiếp ảnh & Check-in',
    tag: 'Cầu Vàng Bà Nà',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Vì sao tôi chỉ cần đặt cọc 30% khi đặt lịch Hướng dẫn viên?',
    a: 'LocalBuddy áp dụng cơ chế thanh toán hai chặng minh bạch theo chuẩn Local Buddy: Du khách chỉ cần thanh toán 30% tiền cọc sau khi Hướng dẫn viên chấp nhận yêu cầu để khóa lịch nguyên tử trong 15 phút. 70% còn lại bạn chỉ phải thanh toán sau khi chuyến đi thực tế đã hoàn thành.',
  },
  {
    q: 'Chính sách hoàn tiền cọc khi hủy lịch được quy định như thế nào?',
    a: 'Chính sách hủy đơn minh bạch theo thời gian hủy trước giờ hẹn: Nếu bạn hủy trước trên 48 giờ, hệ thống hoàn trả 100% tiền cọc; hủy từ 24 đến 48 giờ, hoàn 50% tiền cọc; hủy dưới 24 giờ phạt 100% cọc để bồi hoàn cho Hướng dẫn viên. Trường hợp Hướng dẫn viên hủy đơn, bạn luôn được hoàn 100% tiền cọc ngay lập tức.',
  },
  {
    q: 'Giá thuê trên website tính theo đầu người hay tính theo giờ?',
    a: 'Toàn bộ đơn giá trên LocalBuddy được tính THEO GIỜ của Hướng dẫn viên (từ 80.000 ₫ đến 500.000 ₫/giờ). Đơn giá áp dụng chung cho cả nhóm du khách (tối đa 20 người), hoàn toàn không thu thêm phụ phí theo đầu người.',
  },
  {
    q: 'Làm thế nào để tôi liên hệ trực tiếp với Hướng dẫn viên?',
    a: 'Sau khi Hướng dẫn viên chấp nhận yêu cầu và bạn hoàn tất đặt cọc 30%, hệ thống tự động khởi tạo Thỏa thuận dịch vụ điện tử (SERVICE_AGREEMENT) và cung cấp đầy đủ Số điện thoại & Email của Hướng dẫn viên để hai bên kết nối trực tiếp.',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { verifiedGuides, slots, reviews, getUserById, getGuideById } = useBookingContext();

  const [selectedArea, setSelectedArea] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedHours, setSelectedHours] = useState('3');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const availableDates = Array.from(
    new Set(slots.filter(isBookableSlot).map((s) => s.date))
  ).sort();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedArea) params.set('area', selectedArea);
    if (selectedDate) params.set('date', selectedDate);
    if (selectedHours) params.set('hours', selectedHours);
    navigate(`/guides?${params.toString()}`);
  };

  return (
    <div className="home-page bg-bg text-ink">
      <section className="home-hero-band">
        <div className="lb-container home-hero">
          <div className="hero-copy">
            <Link to="/how-it-works" className="hero-eyebrow">
              <Logo variant="icon" size="sm" />
              <span>Khám phá Đà Nẵng cùng Hướng dẫn viên bản địa</span>
            </Link>
            <h1 className="hero-title">
              Trải nghiệm đầy mê hoặc,
              <span>cùng người bản xứ tuyệt vời</span>
            </h1>
            <p className="hero-description">
              Khám phá những góc nhìn mới tại Đà Nẵng, đồng hành theo giờ cùng Hướng dẫn viên am hiểu địa phương.
            </p>
            <form onSubmit={handleSearch} aria-label="Tìm Hướng dẫn viên tại Đà Nẵng" className="hero-search">
              <div className="hero-search-field hero-search-area">
                <MapPin aria-hidden="true" size={20} />
                <div>
                  <label htmlFor="hp-search-area">Bạn muốn đi đâu?</label>
                  <select id="hp-search-area" value={selectedArea} onChange={(e) => setSelectedArea(e.target.value)}>
                    <option value="">Toàn Đà Nẵng</option>
                    {DANANG_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
                  </select>
                </div>
              </div>
              <div className="hero-search-field">
                <Calendar aria-hidden="true" size={20} />
                <div>
                  <label htmlFor="hp-search-date">Ngày khởi hành</label>
                  {isSupabaseV3Mode ? <input type="date" id="hp-search-date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} /> : <select id="hp-search-date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}>
                    <option value="">Mọi ngày</option>
                    {availableDates.map((d) => <option key={d} value={d}>{formatDate(d)}</option>)}
                  </select>}
                </div>
              </div>
              <div className="hero-search-field">
                <Clock aria-hidden="true" size={20} />
                <div>
                  <label htmlFor="hp-search-hours">Thời lượng</label>
                  <select id="hp-search-hours" value={selectedHours} onChange={(e) => setSelectedHours(e.target.value)}>
                    {[1, 2, 3, 4, 6, 8].map((h) => <option key={h} value={h}>{h} giờ</option>)}
                  </select>
                </div>
              </div>
              <button type="submit" className="hero-search-submit">
                <Search size={20} aria-hidden="true" /> Tìm kiếm
              </button>
            </form>
            <div className="hero-reassurance">
              <span><ShieldCheck size={18} aria-hidden="true" /> Hồ sơ Hướng dẫn viên đã xác thực</span>
              <span><Clock size={18} aria-hidden="true" /> Chủ động chọn lịch đồng hành</span>
            </div>
          </div>
          <div className="hero-destinations">
            <div className="hero-mosaic">
              {[DESTINATION_CARDS[0], DESTINATION_CARDS[4], DESTINATION_CARDS[5], DESTINATION_CARDS[2]].map((item, index) => (
                <Link to={`/guides?area=${encodeURIComponent(item.areaParam)}`} className={`hero-photo hero-photo-${index + 1}`} key={item.id}>
                  <img
                    src={item.image.replace('.webp', '-480.webp')}
                    alt={item.destination}
                    width={480}
                    height={[640, 480, 360, 290][index]}
                    loading={index < 2 ? 'eager' : 'lazy'}
                    fetchPriority={index === 0 ? 'high' : 'auto'}
                  />
                  <div className="hero-photo-caption">
                    <span>{index < 2 ? 'Khám phá cùng HDV' : 'Góc nhìn địa phương'}</span>
                    <h3>{item.destination}</h3>
                  </div>
                </Link>
              ))}
            </div>
            <Link to="/guides" className="hero-region"><MapPin size={16} aria-hidden="true" /> Đà Nẵng, Việt Nam</Link>
          </div>
        </div>
      </section>

      {/* 2. KHỐI THẺ ĐIỂM ĐẾN 'VIVEZ LOCAL DANS DES VILLES CHARMANTES' (Chuẩn 100% mẫu Withlocals media_1794289944077_b9ba7517.jpg) */}
      <section className="lb-container space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className=" font-extrabold text-ink tracking-tight text-section">
              Trải nghiệm bản địa tại các <span className="text-primary-dark">Điểm đến quyến rũ</span>
            </h2>
            <p className="text-body text-muted mt-1 font-medium">
              Tìm kiếm buổi đồng hành riêng tư với một trong những hướng dẫn viên bản xứ của chúng tôi
            </p>
          </div>
          <Link
            to="/guides"
            className="text-caption font-bold text-primary-dark hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>Tất cả điểm đến & Hướng dẫn viên</span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </Link>
        </div>

        {/* Lưới thẻ theo phong cách thẻ thành phố Withlocals có viền ấm rõ nét */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {DESTINATION_CARDS.map((item) => (
            <Link
              key={item.id}
              to={`/guides?area=${encodeURIComponent(item.areaParam)}`}
              className="bg-surface rounded-[26px] overflow-hidden border border-line shadow-xs hover:shadow-xl hover:border-primary transition-all cursor-pointer flex flex-col justify-between group"
            >
              {/* Phần ảnh trên với tiêu đề QUE FAIRE À / TRẢI NGHIỆM TẠI */}
              <div className="relative h-60 sm:h-64 overflow-hidden">
                <img
                  src={item.image}
                  alt={item.destination}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-overlay/80 via-overlay/30 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-center">
                  <span className="inline-block text-label font-bold uppercase tracking-[0.2em] text-surface/90 border-b border-surface/40 pb-1 mb-1">
                    BẠN MUỐN LÀM GÌ TẠI
                  </span>
                  <h3 className="  font-extrabold text-surface drop-shadow-sm text-card">
                    {item.destination}
                  </h3>
                </div>
              </div>

              {/* Phần thân mô tả trên nền kem Withlocals nhẹ */}
              <div className="p-6 space-y-5 flex-1 flex flex-col justify-between bg-surface">
                <p className="text-body text-muted leading-relaxed">
                  {item.desc}
                </p>

                {/* Hàng dưới: Avatar Hướng dẫn viên + Vòng tròn xanh lá + Nút hồng mận Withlocals */}
                <div className="pt-4 border-t border-line flex items-center justify-between gap-3">


                  <span
                    className="px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-surface text-label font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    Khám phá điểm đến
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. KHỐI TOUR ẨM THỰC & VĂN HÓA ĐÁNH SỐ (1-5) (Chuẩn 100% ảnh mẫu Withlocals media_1794290060825_b0cb0216.jpg) */}
      <section className="lb-container space-y-6">
        <div>
          <h2 className=" font-extrabold text-ink tracking-tight text-section">
            Tour Ẩm thực & Văn hóa <span className="text-primary-dark">Đặc sắc</span>
          </h2>
          <p className="text-body text-muted mt-1 font-medium">
            Hành trình vị giác và giai thoại miền Trung không thể nào quên cùng hướng dẫn viên sành ăn
          </p>
        </div>

        {/* Lưới các thẻ ẩm thực đánh số Withlocals với viền ấm var(--line) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {NUMBERED_TOURS.map((tour) => (
            <div
              key={tour.id}
              onClick={() => navigate(`/guides?skill=${encodeURIComponent(tour.param)}`)}
              className="bg-surface rounded-[24px] overflow-hidden border border-line shadow-xs hover:shadow-xl hover:border-primary transition-all cursor-pointer flex flex-col justify-between group"
            >
              {/* Ảnh món ăn hoặc cảnh quan phía trên */}
              <div className="relative h-56 sm:h-60 overflow-hidden">
                <img
                  src={tour.image}
                  alt={tour.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-overlay/60 via-transparent to-transparent" />

              </div>

              {/* Phần thông tin đánh số */}
              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <h3 className="  font-extrabold text-ink group-hover:text-primary-dark transition-colors text-card">
                    {tour.shortTitle}
                  </h3>
                  <p className="text-body text-muted leading-relaxed line-clamp-3">
                    {tour.desc}
                  </p>
                </div>

                {/* Hàng nút dưới cùng: Avatar stack + green circle + Magenta button */}
                <div className="pt-4 border-t border-line flex items-center justify-between gap-3">


                  <button
                    type="button"
                    className="px-4 py-2 rounded-xl bg-surface hover:bg-bg border border-primary text-primary-dark font-bold text-label shadow-xs transition-colors cursor-pointer group-hover:bg-accent-hover group-hover:text-surface"
                  >
                    Khám phá trải nghiệm
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. QUY TRÌNH 3 BƯỚC HOẠT ĐỘNG (Thẻ trắng viền ấm var(--line) trên nền sáng) */}
      <section className="lb-container">
        <div className="bg-surface rounded-[32px] p-8 sm:p-12 border border-line shadow-xs space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="inline-block px-3.5 py-1 rounded-full bg-bg text-primary-dark border border-line text-label font-bold uppercase tracking-wider">
              Quy trình 3 bước Local Buddy
            </span>
            <h2 className=" font-extrabold text-ink tracking-tight text-section">
              Cách LocalBuddy vận hành
            </h2>
            <p className="text-body text-muted">
              Cơ chế thanh toán hai chặng 30% / 70% bảo vệ trọn vẹn cả du khách và Hướng dẫn viên
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-bg/50 rounded-[22px] p-6 space-y-3 border border-line">
              <div className="w-12 h-12 rounded-2xl bg-surface text-primary-dark border border-line font-extrabold text-name flex items-center justify-center shadow-xs">
                1
              </div>
              <h3 className=" font-extrabold text-ink text-card">
                Chọn Hướng dẫn viên & Khung giờ
              </h3>
              <p className="text-body text-muted leading-relaxed">
                Khám phá hồ sơ Hướng dẫn viên Đà Nẵng đã xác thực KYC. Chọn ngày, khung giờ rảnh thật và gửi yêu cầu (hoàn toàn chưa tính phí).
              </p>
            </div>

            <div className="bg-bg/50 rounded-[22px] p-6 space-y-3 border border-line">
              <div className="w-12 h-12 rounded-2xl bg-surface text-primary-dark border border-line font-extrabold text-name flex items-center justify-center shadow-xs">
                2
              </div>
              <h3 className=" font-extrabold text-ink text-card">
                HDV nhận đơn & Cọc 30%
              </h3>
              <p className="text-body text-muted leading-relaxed">
                Hướng dẫn viên phản hồi trong 24 giờ. Khi chấp nhận, hệ thống giữ chỗ 15 phút để bạn nộp cọc 30%, nhận thỏa thuận dịch vụ và số liên hệ trực tiếp.
              </p>
            </div>

            <div className="bg-bg/50 rounded-[22px] p-6 space-y-3 border border-line">
              <div className="w-12 h-12 rounded-2xl bg-surface text-primary-dark border border-line font-extrabold text-name flex items-center justify-center shadow-xs">
                3
              </div>
              <h3 className=" font-extrabold text-ink text-card">
                Đồng hành & Tất toán 70%
              </h3>
              <p className="text-body text-muted leading-relaxed">
                Gặp gỡ tại điểm hẹn Đà Nẵng, tận hưởng chuyến đi riêng tư. Kết thúc tour, bạn thanh toán 70% còn lại qua cổng Online hoặc Tiền mặt trực tiếp.
              </p>
            </div>
          </div>

          <div className="text-center pt-2">
            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-accent hover:bg-accent-hover text-surface font-bold text-caption shadow-xs transition-all"
            >
              <span>Xem hướng dẫn chi tiết trang giới thiệu</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. HÀNG GUIDE TIÊU BIỂU (Thẻ HDV chuẩn với viền var(--line)) */}
      {isDemoMode && verifiedGuides.length > 0 && <section className="lb-container space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
              Hướng dẫn viên tiêu biểu
            </span>
            <h2 className=" font-extrabold text-ink tracking-tight text-section">
              Hướng dẫn viên bản địa Đà Nẵng
            </h2>
          </div>
          <Link
            to="/guides"
            className="px-5 py-2.5 rounded-full bg-surface border border-line text-caption font-bold text-ink hover:bg-surface-soft shadow-xs"
          >
            Xem tất cả
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {verifiedGuides.map(({ user, profile }) => (
            <GuideCard
              key={user.id}
              id={user.id}
              name={user.fullName}
              tagline={profile.tagline}
              bio={profile.bio}
              hourlyRate={profile.hourlyRate}
              avgRating={profile.avgRating}
              totalReviews={profile.totalReviews}
              completedTours={profile.completedTours}
              areas={profile.areas}
              languages={profile.languages}
              skills={profile.skills}
              avatarUrl={profile.avatarUrl}
              coverUrl={profile.coverUrl}
              isVerified={profile.isVerified}
              to={`/guides/${user.id}`}
            />
          ))}
        </div>
      </section>}

      {/* 7. CHỦ ĐỀ TRẢI NGHIỆM ĐÀ NẴNG */}
      <section className="lb-container space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
              Trải nghiệm theo chủ đề
            </span>
            <h2 className=" font-extrabold text-ink tracking-tight text-section">
              Khám phá Đà Nẵng theo cách của bạn
            </h2>
          </div>
          <Link
            to="/guides"
            className="text-caption font-bold text-muted hover:text-ink"
          >
            Tất cả chủ đề
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {EXPERIENCES.map((exp) => (
            <div
              key={exp.id}
              onClick={() => navigate(`/guides?skill=${encodeURIComponent(exp.param)}`)}
              className="bg-surface border border-line hover:border-primary rounded-[24px] overflow-hidden cursor-pointer transition-all hover:shadow-xl flex flex-col justify-between group shadow-xs"
            >
              {/* Ảnh thực tế địa danh Đà Nẵng */}
              <div className="relative h-44 sm:h-48 overflow-hidden bg-surface-soft">
                <img
                  src={exp.image}
                  alt={exp.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-overlay/60 via-transparent to-transparent" />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-surface/95 text-ink text-label font-bold border border-line shadow-xs flex items-center gap-1.5">
                  <span>{exp.icon}</span>
                  <span>{exp.tag}</span>
                </span>
              </div>

              {/* Nội dung mô tả */}
              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className=" font-bold text-ink group-hover:text-primary-dark transition-colors leading-snug text-card">
                    {exp.title}
                  </h3>
                  <p className="text-body text-muted mt-1.5 line-clamp-2 leading-relaxed">
                    {exp.desc}
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-between text-label font-bold text-primary-dark">
                  <span>Khám phá ngay</span>
                  <span className="group-hover:translate-x-1 transition-transform">→</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. ĐÁNH GIÁ THỰC TẾ TỪ DU KHÁCH */}
      {isDemoMode && reviews.length > 0 && (
        <section className="lb-container space-y-6">
          <div className="text-center max-w-xl mx-auto space-y-1">
            <span className="text-label font-bold uppercase tracking-wider text-primary-dark">
              Đánh giá xác thực
            </span>
            <h2 className=" font-extrabold text-ink tracking-tight text-section">
              Cảm nhận của du khách sau chuyến đi
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 3).map((rev) => {
              const tourist = getUserById(rev.touristId);
              const guide = getGuideById(rev.guideId);
              return (
                <div
                  key={rev.id}
                  className="bg-surface border border-line rounded-[24px] p-6 space-y-4 flex flex-col justify-between shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-1 text-rating text-caption">
                      <RatingStars value={rev.stars} />
                    </div>
                    <p className="text-body text-muted leading-relaxed italic">
                      “{rev.comment}”
                    </p>
                  </div>

                  <div className="pt-3 border-t border-line flex items-center justify-between text-label">
                    <div>
                      <strong className="block text-ink">{tourist?.fullName || 'Du khách'}</strong>
                      <span className="text-muted">{rev.createdAt.split('T')[0]}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-bg text-label font-semibold text-ink border border-line">
                      Hướng dẫn viên: {guide?.user.fullName || 'Đà Nẵng'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 9. CTA TRỞ THÀNH GUIDE (Thẻ trắng viền ấm var(--line)) */}
      <section className="lb-container">
        <div className="bg-surface rounded-[32px] p-8 sm:p-12 border border-line flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xs">
          <div className="space-y-3 max-w-xl text-center sm:text-left">
            <span className="inline-block px-3.5 py-1 rounded-full bg-bg text-primary-dark text-label font-bold border border-line">
              Dành cho Hướng dẫn viên Đà Nẵng
            </span>
            <h2 className=" font-extrabold text-ink tracking-tight text-section">
              Bạn là người Đà Nẵng am hiểu văn hóa và ẩm thực quê hương?
            </h2>
            <p className="text-body text-muted leading-relaxed">
              Trở thành Hướng dẫn viên LocalBuddy để kết nối du khách khắp thế giới, chủ động bật lịch rảnh theo giờ và nhận thù lao xứng đáng, minh bạch.
            </p>
          </div>

          <div className="shrink-0">
            <Link
              to="/dang-ky?role=guide"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-accent hover:bg-accent-hover text-surface text-caption font-bold shadow-md transition-all transform hover:scale-105"
            >
              <span>Đăng ký làm Hướng dẫn viên ngay</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <p className="lb-container text-label text-muted">
        Ảnh đèn lồng Hội An: <a className="text-primary-dark underline" href="https://commons.wikimedia.org/wiki/File:Decorative_multi-coloured_lanterns.jpg" target="_blank" rel="noreferrer">Fa2f / Wikimedia Commons</a>, <a className="text-primary-dark underline" href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>. Ảnh hiển thị theo khung cắt.
      </p>

      {/* 10. FAQ ACCORDION (Viền ấm var(--line)) */}
      <section className="lb-container space-y-6">
        <div className="text-center space-y-1">
          <span className="text-label font-bold uppercase tracking-wider text-muted">
            Giải đáp thắc mắc
          </span>
          <h2 className=" font-extrabold text-ink tracking-tight text-section">
            Câu hỏi thường gặp
          </h2>
        </div>

        <div className="divide-y divide-[var(--line)] border border-line rounded-[24px] bg-surface overflow-hidden shadow-xs">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="p-5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between text-left font-bold text-body-sm text-ink gap-3 cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-primary-dark transition-transform duration-300 shrink-0 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  aria-hidden="true" />
                </button>
                {isOpen && (
                  <p className="mt-3 text-body text-muted leading-relaxed border-t border-bg pt-3">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
