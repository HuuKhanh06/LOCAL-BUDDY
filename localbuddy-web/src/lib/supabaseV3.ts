import { supabase } from './supabase';
import { isSupabaseV3Mode } from './runtimeMode';

export type AccountRole = 'TOURIST' | 'GUIDE' | 'ADMIN';

export interface CurrentAccount {
  id: string;
  role: AccountRole;
  full_name: string;
}

const accountRoles = new Set<AccountRole>(['TOURIST', 'GUIDE', 'ADMIN']);

function requireV3Client() {
  if (!isSupabaseV3Mode || !supabase) throw new Error('V3_UNAVAILABLE');
  return supabase;
}

export async function getCurrentAccount(): Promise<CurrentAccount | null> {
  const client = requireV3Client();
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) return null;

  const { data, error } = await client.rpc('get_current_account').maybeSingle<CurrentAccount>();
  if (error) throw error;
  return data && data.id === session.user.id && accountRoles.has(data.role) ? data : null;
}

export async function signInV3(identifier: string, password: string, adminPortal: boolean): Promise<CurrentAccount | null> {
  const client = requireV3Client();
  const { data, error } = await client.functions.invoke<{ access_token: string; refresh_token: string }>('password-login', {
    body: { identifier, password },
  });
  if (error || !data) return null;
  const { error: sessionError } = await client.auth.setSession(data);
  if (sessionError) return null;
  try {
    const account = await getCurrentAccount();
    if (account && (account.role === 'ADMIN') === adminPortal) return account;
  } catch (error) {
    await client.auth.signOut({ scope: 'local' });
    throw error;
  }
  await client.auth.signOut({ scope: 'local' });
  return null;
}

export async function signOutV3() {
  const { error } = await requireV3Client().auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export interface ManagedAccount { id: string; full_name: string; role: AccountRole; status: 'ACTIVE' | 'LOCKED' | 'INACTIVE' }
export async function getManagedAccounts(page: number) {
  const start = (page - 1) * 20;
  const { data, error, count } = await requireV3Client().from('profiles')
    .select('id,full_name,role,status', { count: 'exact' }).order('full_name').order('id')
    .range(start, start + 19).returns<ManagedAccount[]>();
  if (error) throw error;
  return { accounts: data ?? [], count: count ?? 0 };
}
export async function setManagedAccountStatus(profile: string, active: boolean, reason: string) {
  const { error } = await requireV3Client().rpc('admin_set_account_status', {p_profile: profile, p_status: active ? 'ACTIVE' : 'LOCKED', p_reason: reason.trim()});
  if (error) throw error;
}

export async function getPlatformFee() {
  const {data, error} = await requireV3Client().from('fee_config').select('fee_rate').lte('effective_from', new Date().toISOString())
    .order('effective_from', {ascending:false}).order('id', {ascending:false}).limit(1).maybeSingle();
  if (error) throw error;
  return data ? Number(data.fee_rate) : 0.12;
}
export async function setPlatformFee(percent: number) {
  const {error} = await requireV3Client().rpc('admin_set_fee_rate', {p_rate: percent / 100});
  if (error) throw error;
}
export interface DailyReport { bucket_start: string; bookings_created: number; bookings_completed: number; bookings_cancelled: number; gmv_paid: number; platform_fee: number }
export async function getDailyReport(from: string, to: string): Promise<DailyReport[]> {
  const { data, error } = await requireV3Client().rpc('admin_report', {
    p_from: from, p_to: to, p_bucket: 'day',
  }).returns<DailyReport[]>();
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('INVALID_REPORT_RESPONSE');
  return data;
}

export interface V3GuideSettings {
  headline: string | null;
  bio: string | null;
  hourly_rate: number | null;
  portrait_url: string | null;
  is_verified: boolean;
  guide_khu_vuc: { khu_vuc_id: number }[];
  guide_ngon_ngu: { ngon_ngu_id: number }[];
  guide_chuyen_mon: { chuyen_mon_id: number }[];
}

export interface CatalogItem { id: number; code: string; name_vi: string; name_en: string }
export type GuideCatalogs = { areas: CatalogItem[]; languages: CatalogItem[]; skills: CatalogItem[] };
export async function getGuideCatalogs(): Promise<GuideCatalogs> {
  const read = async (table: 'khu_vuc' | 'ngon_ngu' | 'chuyen_mon') => {
    const { data, error } = await requireV3Client().from(table).select('id,code,name_vi,name_en').order('id').returns<CatalogItem[]>();
    if (error) throw error;
    return data ?? [];
  };
  const [areas, languages, skills] = await Promise.all([read('khu_vuc'),read('ngon_ngu'),read('chuyen_mon')]);
  return { areas, languages, skills };
}

export async function getV3GuideSettings(guideId: string): Promise<V3GuideSettings> {
  const { data, error } = await requireV3Client().from('local_guide')
    .select('headline,bio,hourly_rate,portrait_url,is_verified,guide_khu_vuc(khu_vuc_id),guide_ngon_ngu(ngon_ngu_id),guide_chuyen_mon(chuyen_mon_id)')
    .eq('id', guideId).single<V3GuideSettings>();
  if (error) throw error;
  return data;
}

export async function saveV3GuideSettings(settings: V3GuideSettings) {
  const { error } = await requireV3Client().rpc('update_guide_profile', {
    p_headline: settings.headline,
    p_bio: settings.bio,
    p_hourly_rate: settings.hourly_rate,
    p_portrait_url: settings.portrait_url,
    p_khu_vuc: settings.guide_khu_vuc.map(item => item.khu_vuc_id),
    p_ngon_ngu: settings.guide_ngon_ngu.map(item => item.ngon_ngu_id),
    p_chuyen_mon: settings.guide_chuyen_mon.map(item => item.chuyen_mon_id),
  });
  if (error) throw error;
}

export interface V3AvailabilitySlot {
  id: number;
  start_at: string;
  state: 'AVAILABLE' | 'HOLD' | 'BUSY';
}

export async function getV3Availability(guideId: string, from: string, until: string): Promise<V3AvailabilitySlot[]> {
  const { data, error } = await requireV3Client().from('availability_slot')
    .select('id,start_at,state').eq('guide_id', guideId)
    .gte('start_at', from).lt('start_at', until).order('start_at');
  if (error) throw error;
  return data ?? [];
}

export async function saveV3Availability(add: string[], remove: number[]) {
  const { error } = await requireV3Client().rpc('set_availability', { p_add: add, p_remove: remove });
  if (error) throw error;
}

export interface PublicGuideSummary {
  id: string;
  slug: string;
  full_name: string;
  headline: string | null;
  hourly_rate: number;
  avg_rating: number | null;
  review_count: number;
  total_count: number;
}

export interface PublicGuide extends Omit<PublicGuideSummary, 'total_count'> {
  bio: string | null;
  slots: { start_at: string }[];
  reviews: { rating: number; comment: string | null; created_at: string; tourist_name: string }[];
}

export async function searchV3Guides(query: string, page: number, filters?: {
  area?: number; language?: number; skill?: number; date?: string; hours?: number;
}): Promise<PublicGuideSummary[]> {
  const { data, error } = await requireV3Client().rpc('search_guides', {
    p_q: query.trim().slice(0, 120) || null,
    p_areas: filters?.area ? [filters.area] : null,
    p_langs: filters?.language ? [filters.language] : null,
    p_skills: filters?.skill ? [filters.skill] : null,
    p_date: filters?.date || null,
    p_hours: filters?.hours ?? 1,
    p_page: page,
    p_page_size: 12,
  });
  if (error) throw error;
  return data ?? [];
}

export async function getV3Guide(slug: string): Promise<PublicGuide | null> {
  const { data, error } = await requireV3Client().rpc('get_guide_public', { p_slug: slug });
  if (error) throw error;
  return data ?? null;
}

export function availableV3Starts(slots: PublicGuide['slots'], hours: number): string[] {
  if (!Number.isInteger(hours) || hours < 1 || hours > 8) return [];
  const byTime = new Map(slots.map(({ start_at }) => [Date.parse(start_at), start_at]));
  return [...byTime]
    .sort(([a], [b]) => a - b)
    .filter(([start]) => Number.isFinite(start) && Array.from(
      { length: hours }, (_, offset) => byTime.has(start + offset * 3_600_000),
    ).every(Boolean))
    .map(([, time]) => time);
}

export async function createV3Booking(guide: PublicGuide, input: {
  start: string;
  hours: number;
  guests: number;
  meetingPoint: string;
  notes: string;
  requestId: string;
}): Promise<string> {
  const { data, error } = await requireV3Client().rpc('create_booking', {
    p_guide_id: guide.id,
    p_start: input.start,
    p_hours: input.hours,
    p_meeting_point: input.meetingPoint,
    p_notes: input.notes,
    p_guest_count: input.guests,
    p_idempotency_key: input.requestId,
  });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('BOOKING_RESPONSE_INVALID');
  return data;
}

export interface AccountBooking {
  id: string;
  code: string;
  status: string;
  payment_status: string;
  start_at: string;
  end_at: string;
  guide_deadline: string;
  deposit_deadline: string | null;
  completion_requested_at: string | null;
  tourist_deadline: string | null;
  balance_method: 'ONLINE' | 'CASH' | null;
  hours: number;
  meeting_point: string;
  notes: string;
  total_g: number;
  deposit_d: number;
  balance_b: number;
  has_review?: boolean;
  has_complaint?: boolean;
}

const bookingViews: Record<AccountRole, string> = {
  TOURIST: 'v_tourist_bookings',
  GUIDE: 'v_guide_bookings',
  ADMIN: 'v_admin_bookings',
};

export async function getV3Bookings(role: AccountRole, page: number, id?: string): Promise<{ items: AccountBooking[]; total: number }> {
  const start = (page - 1) * 12;
  const columns = 'id,code,status,payment_status,start_at,end_at,guide_deadline,deposit_deadline,completion_requested_at,tourist_deadline,balance_method,hours,meeting_point,notes,total_g,deposit_d,balance_b';
  const roleColumns = { TOURIST: ',has_review,has_complaint', GUIDE: ',has_complaint', ADMIN: '' };
  const query = requireV3Client().from(bookingViews[role]).select(`${columns}${roleColumns[role]}`, { count: 'exact' });
  if (id) {
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return { items: [], total: 0 };
    query.eq('id', id);
  }
  const { data, count, error } = await query.order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(start, start + 11)
    .returns<AccountBooking[]>();
  if (error) throw error;
  return { items: data ?? [], total: count ?? 0 };
}

export interface ServerNotice { id: number; type: string; booking_id: string | null; created_at: string; read_at: string | null }
export async function getNotices(userId: string, page: number) {
  const start = (page-1)*20;
  const {data, error, count} = await requireV3Client().from('notification')
    .select('id,type,booking_id,created_at,read_at',{count:'exact'}).eq('recipient_id',userId)
    .order('created_at',{ascending:false}).order('id',{ascending:false}).range(start,start+19).returns<ServerNotice[]>();
  if (error) throw error;
  return {items:data ?? [], total:count ?? 0};
}
export async function readNotice(id: number) {
  const {error} = await requireV3Client().rpc('mark_notifications_read', {p_ids:[id]});
  if (error) throw error;
}

export async function submitV3Review(id: string, rating: number, comment: string) {
  const { error } = await requireV3Client().rpc('submit_review', {
    p_booking: id,
    p_rating: rating,
    p_comment: comment.trim() || null,
  });
  if (error && error.message !== 'REVIEW_EXISTS') throw error;
}

export interface V3Complaint {
  id: number;
  booking_id: string;
  reason: string;
  description: string;
  status: 'OPEN' | 'RESOLVED';
  fault: 'GUIDE' | 'TOURIST' | null;
  forfeit_x: number | null;
  admin_note: string | null;
  complaint_file: { id: number; storage_path: string }[];
}

const complaintColumns = 'id,booking_id,reason,description,status,fault,forfeit_x,admin_note,complaint_file(id,storage_path)';
const disputeBucket = 'dispute-evidence';

export async function fileV3Complaint(booking: string, reason: string, description: string, files: string[]) {
  const { error } = await requireV3Client().rpc('file_complaint', {
    p_booking: booking, p_reason: reason.trim(), p_description: description.trim(), p_files: files,
  });
  if (error) throw error;
}

export async function getV3Complaint(booking: string) {
  const { data, error } = await requireV3Client().from('complaint').select(complaintColumns)
    .eq('booking_id', booking).maybeSingle<V3Complaint>();
  if (error) throw error;
  return data;
}

export async function getV3ComplaintQueue(page: number) {
  const first = (page - 1) * 12;
  const { data, count, error } = await requireV3Client().from('complaint').select(complaintColumns, { count: 'exact' })
    .order('id', { ascending: false }).range(first, first + 11).returns<V3Complaint[]>();
  if (error) throw error;
  return { items: data ?? [], total: count ?? 0 };
}

interface V3ServiceAgreement {
  start_at: string;
  end_at: string;
  meeting_point: string;
  notes: string;
  total: number;
  deposit: number;
  balance: number;
  tourist: { name: string; email: string; phone: string | null };
  guide: { name: string; email: string; phone: string | null };
}

export async function getV3DisputeContext(booking: string) {
  const client = requireV3Client();
  const [summary, agreement, log, payments] = await Promise.all([
    client.from('v_admin_bookings').select('code,deposit_d').eq('id', booking).single<{ code: string; deposit_d: number }>(),
    client.rpc('get_service_agreement', { p_booking: booking }),
    client.from('v_booking_log').select('id,action,created_at').eq('booking_id', booking).order('id')
      .returns<{ id: number; action: string; created_at: string }[]>(),
    client.from('payment_transaction').select('id,kind,status,amount,created_at').eq('booking_id', booking).order('id')
      .returns<{ id: number; kind: string; status: string; amount: number; created_at: string }[]>(),
  ]);
  for (const response of [summary, agreement, log, payments]) if (response.error) throw response.error;
  if (!summary.data) throw new Error('BOOKING_RESPONSE_INVALID');
  return { summary: summary.data, agreement: agreement.data as V3ServiceAgreement | null, log: log.data ?? [], payments: payments.data ?? [] };
}

export async function resolveV3Dispute(id: number, fault: 'GUIDE' | 'TOURIST', forfeit: number, note: string) {
  const { error } = await requireV3Client().rpc('admin_resolve_dispute', {
    p_complaint: id, p_fault: fault, p_forfeit_x: forfeit, p_note: note.trim(),
  });
  if (error) throw error;
}

export async function respondV3Booking(id: string, accept: boolean, reason?: string) {
  const { error } = await requireV3Client().rpc('guide_respond', {
    p_booking: id,
    p_accept: accept,
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
}

export async function advanceV3Booking(
  id: string,
  action: 'request_completion' | 'tourist_confirm' | 'choose_cash' | 'confirm_cash_received',
) {
  const request = action === 'choose_cash'
    ? requireV3Client().rpc('choose_balance', { p_booking: id, p_method: 'CASH' })
    : requireV3Client().rpc(action, { p_booking: id });
  const { error } = await request;
  if (error) throw error;
}

export interface CancellationQuote {
  case_code: string;
  hours_left: number;
  penalty_amount: number;
  refund_amount: number;
  violation_warning: boolean;
}

export async function previewV3Cancellation(id: string): Promise<CancellationQuote> {
  const { data, error } = await requireV3Client().rpc('preview_cancellation', { p_booking: id })
    .single<CancellationQuote>();
  if (error) throw error;
  return data;
}

export async function confirmV3Cancellation(id: string, reason: string, quote: CancellationQuote) {
  const { error } = await requireV3Client().rpc('confirm_cancellation', {
    p_booking: id,
    p_reason: reason,
    p_case_code: quote.case_code,
    p_penalty_amount: quote.penalty_amount,
    p_refund_amount: quote.refund_amount,
  });
  if (error?.message === 'CANCELLATION_QUOTE_CHANGED') return false;
  if (error) throw error;
  return true;
}

export interface V3KycSubmission {
  id: number;
  guide_id: string;
  doc_type: 'CCCD' | 'STUDENT_CARD';
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  review_note: string | null;
  created_at: string;
  kyc_file: { id: number }[];
}

export async function getV3KycSubmissions(page: number) {
  const index = (page - 1) * 12;
  const { data, count, error } = await requireV3Client().from('kyc_submission')
    .select('id,guide_id,doc_type,status,review_note,created_at,kyc_file(id)', { count: 'exact' })
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(index, index + 11).returns<V3KycSubmission[]>();
  if (error) throw error;
  return { items: data ?? [], total: count ?? 0 };
}

const evidenceExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

export function isValidV3Document(file: File) {
  return Object.hasOwn(evidenceExtensions, file.type) && file.size > 0 && file.size <= 5_242_880;
}

export async function uploadV3DisputeFile(owner: string, booking: string, file: File) {
  if (!isValidV3Document(file)) throw new Error('INVALID_DISPUTE_FILE');
  const path = `${owner}/${booking}/${crypto.randomUUID()}${evidenceExtensions[file.type]}`;
  const { error } = await requireV3Client().storage.from(disputeBucket).upload(path, file, {
    upsert: false, contentType: file.type,
  });
  if (error) throw error;
  return path;
}

export async function getV3DisputeFileLink(path: string) {
  const { data, error } = await requireV3Client().storage.from(disputeBucket).createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function uploadV3KycFile(account: CurrentAccount, file: File) {
  if (account.role !== 'GUIDE' || !isValidV3Document(file)) throw new Error('KYC_FILE_INVALID');
  const path = `${account.id}/${crypto.randomUUID()}${evidenceExtensions[file.type]}`;
  const { error } = await requireV3Client().storage.from('kyc-documents').upload(path, file, {
    upsert: false,
    contentType: file.type,
  });
  if (error) throw error;
  return path;
}

export async function submitV3Kyc(type: V3KycSubmission['doc_type'], paths: string[]) {
  const { error } = await requireV3Client().rpc('submit_kyc', {
    p_doc_type: type, p_paths: paths,
  });
  if (error) throw error;
}

export async function reviewV3Kyc(id: number, approve: boolean, note: string) {
  const { error } = await requireV3Client().rpc('admin_review_kyc', {
    p_submission: id, p_approve: approve, p_note: note.trim() || null,
  });
  if (error) throw error;
}

export async function getV3KycLink(id: number): Promise<string> {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('KYC_FILE_INVALID');
  const { data, error } = await requireV3Client().functions.invoke<{ url: string }>('kyc-file-link', {
    body: { fileId: String(id) },
  });
  if (error) throw error;
  const configured = new URL(import.meta.env.VITE_SUPABASE_V3_URL);
  const signed = new URL(data?.url ?? '', configured);
  if (signed.origin !== configured.origin || !signed.pathname.startsWith('/storage/v1/object/sign/kyc-documents/')) {
    throw new Error('KYC_LINK_INVALID');
  }
  return signed.href;
}

export interface V3Payout {
  id: number;
  amount: number;
  bank_name: string;
  bank_account: string;
  account_holder: string;
  status: 'PENDING' | 'APPROVED' | 'TRANSFERRED' | 'REJECTED';
  reject_reason: string | null;
  created_at: string;
}

export async function getV3Payouts(account: CurrentAccount, page: number) {
  const client = requireV3Client();
  const start = (page - 1) * 12;
  const list = client.from('payout_request')
    .select('id,amount,bank_name,bank_account,account_holder,status,reject_reason,created_at', { count: 'exact' })
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(start, start + 11).returns<V3Payout[]>();
  const balance = account.role === 'GUIDE' ? client.rpc('wallet_available', { p_guide: account.id }) : null;
  const [requests, available] = await Promise.all([list, balance]);
  if (requests.error || available?.error) throw requests.error ?? available?.error;
  return { items: requests.data ?? [], total: requests.count ?? 0, available: Number(available?.data ?? 0) };
}

export async function requestV3Payout(input: {
  requestId: string; amount: number; bank: string; account: string; holder: string;
}) {
  const { error } = await requireV3Client().rpc('request_payout_once', {
    p_request_id: input.requestId, p_amount: input.amount, p_bank_name: input.bank,
    p_bank_account: input.account, p_holder: input.holder,
  });
  if (error) throw error;
}

export async function reviewV3Payout(id: number, action: 'approve' | 'reject' | 'complete', reason: string) {
  const client = requireV3Client();
  const request = action === 'reject'
    ? client.rpc('admin_reject_payout', { p_id: id, p_reason: reason })
    : client.rpc(action === 'approve' ? 'admin_approve_payout' : 'admin_complete_payout', { p_id: id });
  const { error } = await request;
  if (error) throw error;
}
