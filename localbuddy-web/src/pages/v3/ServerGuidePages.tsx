import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/GuideCard';
import {
  availableV3Starts, createV3Booking, getCurrentAccount, getV3Guide, getGuideCatalogs, searchV3Guides, type GuideCatalogs,
  type CurrentAccount, type PublicGuide, type PublicGuideSummary,
} from '../../lib/supabaseV3';
import { formatHourlyRate } from '../../utils/money';
import { formatDateTime } from '../../utils/time';
import { displayLocale } from '../../i18n/languages';
import { useV3SessionRevision } from './useV3SessionRevision';

export const ServerGuideDirectoryPage = () => {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const area = params.get('area') ?? '';
  const rawSkill = params.get('skill') ?? '';
  const skill = ({ 'Ẩm thực bản địa': 'food', 'Thiên nhiên & Trekking Sơn Trà': 'nature', 'Khám phá Đà Nẵng về đêm': 'nightlife', 'Nhiếp ảnh & Check-in': 'photography' } as Record<string,string>)[rawSkill] ?? rawSkill;
  const lang = params.get('lang') ?? '';
  const day = params.get('date') ?? '';
  const duration = Math.min(8, Math.max(1, Number.parseInt(params.get('hours') ?? '1', 10) || 1));
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.get('page') ?? '1', 10) || 1));
  const [items, setItems] = useState<PublicGuideSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [catalogs, setCatalogs] = useState<GuideCatalogs>();
  useEffect(() => {
    let active = true;
    getGuideCatalogs().then(value => { if (active) setCatalogs(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [retry]);
  const selectedArea = catalogs?.areas.find(item => item.name_vi === area || item.code === area);
  const selectedSkill = catalogs?.skills.find(item => item.code === skill || item.name_vi === skill);
  const selectedLang = catalogs?.languages.find(item => item.code === lang);

  useEffect(() => {
    let current = true;
    if (!catalogs) return;
    setFailed(false);
    setItems(null);
    if ((area && !selectedArea) || (skill && !selectedSkill) || (lang && !selectedLang) || (day && !/^\d{4}-\d{2}-\d{2}$/.test(day))) {
      setItems([]);
      return;
    }
    searchV3Guides(query, page, { area: selectedArea?.id, skill: selectedSkill?.id, language: selectedLang?.id, date: day, hours: duration }).then(guides => {
      if (current) setItems(guides);
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [query, page, catalogs, area, selectedArea, skill, selectedSkill, lang, selectedLang, day, duration, retry]);

  function goToPage(value: number) {
    if (value !== page) {
      setItems(null);
      setFailed(false);
      setParams(previous => {
        const next = new URLSearchParams(previous);
        next.set('page', String(value));
        return next;
      });
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-5 p-5">
      <h1 className="text-page font-bold">{t('nav_guides')}</h1>
      <form key={params.toString()} className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        setFailed(false);
        setParams(previous => {
          const next = new URLSearchParams(previous);
          for (const key of ['q', 'area', 'lang', 'skill', 'date', 'hours']) {
            const value = String(fields.get(key) ?? '').trim();
            if (value) next.set(key, value); else next.delete(key);
          }
          next.delete('page');
          return next;
        });
      }}>
        <Input key={query} name="q" type="search" label="Tìm hướng dẫn viên" defaultValue={query} maxLength={120} />
        {catalogs && ([
          { name: 'area', title: t('ui:Khu vực', { defaultValue: 'Khu vực' }), items: catalogs.areas, value: selectedArea?.code },
          { name: 'lang', title: t('ui:Ngôn ngữ', { defaultValue: 'Ngôn ngữ' }), items: catalogs.languages, value: selectedLang?.code },
          { name: 'skill', title: t('ui:Chuyên môn', { defaultValue: 'Chuyên môn' }), items: catalogs.skills, value: selectedSkill?.code },
        ] as const).map(filter => <label key={filter.name} className="grid gap-1">{filter.title}
          <select className="rounded-xl border border-line p-2" name={filter.name} defaultValue={filter.value ?? ''}>
            <option value="">{t('common_all')}</option>
            {filter.items.map(item => <option value={item.code} key={item.id}>{i18n.language === 'vi' ? item.name_vi : item.name_en}</option>)}
          </select>
        </label>)}
        <Input name="date" type="date" label="Ngày khởi hành" defaultValue={day} />
        <Input name="hours" type="number" label="Số giờ" min={1} max={8} defaultValue={duration} />
        <Button type="submit">{t('hero_search_btn')}</Button>
      </form>
      {failed ? <ErrorState message={t('msg_update_failed')} onRetry={() => {
        setFailed(false);
        setItems(null);
        setRetry(count => count + 1);
      }} /> : !items ? <LoadingState /> : (
        <>
          {items.length === 0 && <EmptyState title={t('msg_no_guide_matched')} />}
          {items.map(guide => (
            <Link key={guide.id} className="block space-y-1 rounded-2xl border border-line bg-surface p-4 hover:border-primary" to={{ pathname: '/guides/' + encodeURIComponent(guide.slug), search: new URLSearchParams({ hours: String(duration), ...(day ? { date: day } : {}) }).toString() }}>
              <h2 className="font-bold">{guide.full_name}</h2>
              <p className="text-muted">{guide.headline}</p>
              <p>{formatHourlyRate(guide.hourly_rate)}</p>
            </Link>
          ))}
          {(page > 1 || (items[0] && page * 12 < items[0].total_count)) && (
            <div className="flex gap-2">
              <Button variant="outline" disabled={page === 1} onClick={() => goToPage(page - 1)}>Trang trước</Button>
              <Button variant="outline" disabled={page >= 1000 || !items[0] || page * 12 >= items[0].total_count} onClick={() => goToPage(page + 1)}>Trang sau</Button>
            </div>
          )}
        </>
      )}
    </section>
  );
};

const ServerGuideBooking = ({ guide, account }: { guide: PublicGuide; account: CurrentAccount | null }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const retry = useRef<{ key: string; signature: string } | null>(null);
  const hours = Math.min(8, Math.max(1, Number.parseInt(params.get('hours') ?? '1', 10) || 1));
  const starts = availableV3Starts(guide.slots, hours);
  const day = params.get('date');
  const preferredStart = day && starts.find(value => new Date(Date.parse(value) + 7 * 3_600_000).toISOString().slice(0, 10) === day);
  const start = starts.find(value => value === params.get('start')) ?? (day ? preferredStart || '' : starts[0] ?? '');
  const returnTo = `${location.pathname}?${new URLSearchParams({ start, hours: String(hours) })}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !start || account?.role !== 'TOURIST') return;
    const fields = new FormData(event.currentTarget);
    const meetingPoint = String(fields.get('meeting') ?? '').trim();
    const notes = String(fields.get('notes') ?? '').trim();
    const guests = Number(fields.get('guests'));
    if (!meetingPoint || !notes || !Number.isInteger(guests) || guests < 1) return;
    const signature = JSON.stringify([guide.id, start, hours, guests, meetingPoint, notes]);
    const saved = retry.current?.signature === signature ? retry.current : {
      key: crypto.randomUUID(), signature,
    };
    retry.current = saved;
    setBusy(true);
    setFailed(false);
    try {
      await createV3Booking(guide, { start, hours, guests, meetingPoint, notes, requestId: saved.key });
      navigate('/don-cua-toi');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={event => void submit(event)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">Số giờ
          <select value={hours} className="rounded-xl border border-line bg-surface px-3" disabled={busy}
            onChange={event => setParams({ hours: event.target.value, ...(day ? { date: day } : {}) }, { replace: true })}>
            {Array.from({ length: 8 }, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Khung giờ
          <select value={start} className="rounded-xl border border-line bg-surface px-3" disabled={!starts.length || busy}
            onChange={event => setParams({ hours: String(hours), start: event.target.value }, { replace: true })}>
            {!start && <option value="">Không có khung giờ phù hợp.</option>}
            {starts.map(value => <option key={value} value={value}>{formatDateTime(value)}</option>)}
          </select>
        </label>
      </div>
      {!start ? <p>Không có khung giờ phù hợp.</p> : !account ? (
        <Link to={`/dang-nhap?returnTo=${encodeURIComponent(returnTo)}`} className="underline">{t('common_login')}</Link>
      ) : account.role !== 'TOURIST' ? <p>Chỉ du khách có thể gửi yêu cầu đặt lịch.</p> : (
        <>
          <Input name="guests" label="Số khách" type="number" min={1} step={1} defaultValue={1} required disabled={busy} />
          <Input name="meeting" label="Điểm hẹn" maxLength={300} required disabled={busy} />
          <Textarea name="notes" label="Ghi chú yêu cầu" maxLength={1500} required disabled={busy} />
          {failed && <p role="alert" className="text-danger">{t('msg_update_failed')}</p>}
          <Button type="submit" isLoading={busy}>Gửi yêu cầu</Button>
        </>
      )}
    </form>
  );
};

export const ServerGuideProfilePage = () => {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const [page, setPage] = useState<{ slug: string; revision: number; guide: PublicGuide | null; account: CurrentAccount | null }>();
  const revision = useV3SessionRevision();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    Promise.all([getV3Guide(id), getCurrentAccount()]).then(([guide, account]) => {
      if (current) setPage({ slug: id, revision, guide, account });
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [id, retry, revision]);

  if (failed) return <ErrorState message={t('msg_update_failed')} onRetry={() => {
    setFailed(false);
    setPage(undefined);
    setRetry(value => value + 1);
  }} />;
  if (page?.slug !== id || page.revision !== revision) return <LoadingState />;
  if (!page.guide) return <EmptyState title={t('msg_no_guide_matched')} />;

  return (
    <section className="mx-auto max-w-2xl space-y-4 p-5">
      <Link className="underline" to="/guides">{t('nav_guides')}</Link>
      <h1 className="text-page font-bold">{page.guide.full_name}</h1>
      <p>{page.guide.headline}</p>
      <p>{page.guide.bio}</p>
      <p className="font-bold">{formatHourlyRate(page.guide.hourly_rate)}</p>
      <ServerGuideBooking key={page.guide.id} guide={page.guide} account={page.account} />
      <section className="space-y-3 border-t border-line pt-4">
        <h2 className="font-bold">Đánh giá xác thực</h2>
        {page.guide.avg_rating != null && <p>
          {new Intl.NumberFormat(displayLocale(), { maximumFractionDigits: 2 }).format(page.guide.avg_rating)}/5 · {page.guide.review_count} đánh giá
        </p>}
        {page.guide.reviews.length === 0
          ? <p>Chưa có đánh giá nào cho Hướng dẫn viên này.</p>
          : page.guide.reviews.map((review, index) => (
            <article key={`${review.created_at}-${index}`} className="rounded-xl border border-line bg-surface p-3">
              <p className="font-semibold">{review.tourist_name} · {review.rating}/5</p>
              <p>{formatDateTime(review.created_at)}</p>
              {review.comment && <p className="whitespace-pre-wrap break-words">{review.comment}</p>}
            </article>
          ))}
      </section>
    </section>
  );
};
