import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const migrations = [
  '20261110000001_core_schema.sql',
  '20261110000002_functions.sql',
  '20261110000003_security.sql',
  '20261129000002_wallet_access.sql',
  '20261129000007_confirm_cancellation_quote.sql',
  '20261129000009_retry_kyc_submission.sql',
  '20261129000010_idempotent_payout_request.sql',
  '20261129000011_review_access.sql',
  '20261207000003_search_contiguous_hours.sql',
];
const tourist = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const guide = '10000000-0000-4000-8000-000000000003';
const admin = '10000000-0000-4000-8000-000000000004';

describe('v3 PostgreSQL booking workflow', () => {
  const db = new PGlite();

  beforeAll(async () => {
    for (const migration of migrations) {
      await db.exec(await readFile(new URL(`../../../supabase/migrations_v3/${migration}`, import.meta.url), 'utf8'));
    }
    await db.exec(`
      create schema storage;
      create table storage.buckets (
        id text primary key, name text not null, public boolean, file_size_limit bigint, allowed_mime_types text[]
      );
      create table storage.objects (bucket_id text, name text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to anon, authenticated;
      grant all on storage.objects to anon, authenticated;
      create policy legacy_storage_access on storage.objects for all to anon, authenticated
        using (true) with check (true);
    `);
    await db.exec(await readFile(new URL('../../../supabase/migrations_v3/20261129000012_private_dispute_files.sql', import.meta.url), 'utf8'));
    await db.exec(`
      insert into profiles (id, role, full_name, email) values
        ('${tourist}', 'TOURIST', 'Traveler One', 'one@example.test'),
        ('${other}', 'TOURIST', 'Traveler Two', 'two@example.test'),
        ('${guide}', 'GUIDE', 'Guide One', 'guide@example.test'),
        ('${admin}', 'ADMIN', 'Admin One', 'admin@example.test');
      insert into tourist (id) values ('${tourist}'), ('${other}');
      insert into local_guide (id, slug, hourly_rate, is_verified)
        values ('${guide}', 'guide-one', 200001, true);
      insert into availability_slot (guide_id, start_at, end_at)
      select '${guide}', date_trunc('hour', now()) + interval '3 days' + n * interval '1 hour',
             date_trunc('hour', now()) + interval '3 days' + (n + 1) * interval '1 hour'
      from generate_series(0, 2) as n;
    `);
  });

  afterAll(async () => db.close());

  it('requires consecutive hours on the selected Vietnam date, including when no start hour is supplied', async () => {
    await db.exec('begin');
    try {
      await db.query(`
        insert into availability_slot (guide_id, start_at, end_at)
        select $1, s, s + interval '1 hour' from (
          select (((now() at time zone 'Asia/Ho_Chi_Minh')::date + 10 + time '09:00') at time zone 'Asia/Ho_Chi_Minh') + n * interval '1 hour' as s
          from unnest(array[0,2,3]) as n
        ) slots`, [guide]);
      await session('anon');
      const find = (hours: number, hour: number | null) => db.query(
        "select id from search_guides(p_date => (now() at time zone 'Asia/Ho_Chi_Minh')::date + 10, p_hours => $1, p_hour => $2)", [hours, hour]);
      expect((await find(2, null)).rows).toEqual([{id: guide}]);
      expect((await find(3, null)).rows).toEqual([]);
      expect((await find(2, 9)).rows).toEqual([]);
      expect((await find(2, 11)).rows).toEqual([{id: guide}]);
    } finally { await db.exec('rollback'); }
  });

  it('keeps notices private and reads back server-side admin updates and reporting', async () => {
    await db.exec('begin');
    try {
      const result = await db.query<{ id: number }>("insert into notification (recipient_id,type) values ($1,'ACCOUNT_STATUS') returning id", [guide]);
      const notice = result.rows[0].id;
      await session('authenticated', tourist);
      await db.query('select mark_notifications_read(array[$1::bigint])', [notice]);
      expect((await db.query('select id from notification where id=$1', [notice])).rows).toEqual([]);
      await session('authenticated', guide);
      expect((await db.query('select read_at from notification where id=$1', [notice])).rows).toEqual([{read_at:null}]);
      await db.query('select mark_notifications_read(array[$1::bigint])', [notice]);
      expect((await db.query('select id from notification where id=$1 and read_at is not null', [notice])).rows).toHaveLength(1);
      await session('authenticated', admin);
      await db.query('select admin_set_fee_rate(0.13)');
      expect((await db.query('select fee_rate::float from fee_config order by id desc limit 1')).rows).toEqual([{fee_rate:0.13}]);
      expect((await db.query("select bookings_created from admin_report(now() - interval '2 days', now(), 'day')")).rows.length).toBeGreaterThan(0);
      await db.query("select admin_set_account_status($1,'LOCKED','Test')", [guide]);
      expect((await db.query('select status from profiles where id=$1', [guide])).rows).toEqual([{status:'LOCKED'}]);
    } finally { await db.exec('rollback'); }
  });

  async function session(role: 'authenticated' | 'anon' | 'service_role', account = '') {
    await db.exec(`reset role; set request.jwt.claim.sub = '${account}'; set role ${role};`);
  }

  async function createBooking(account: string, offset: number, hours = 1) {
    await session('authenticated', account);
    const { rows } = await db.query<{ id: string }>(`
      select public.create_booking($1, date_trunc('hour', now()) + interval '3 days' + $2 * interval '1 hour',
        $3, 'Meeting point', 'Notes', 1) as id
    `, [guide, offset, hours]);
    await db.exec('reset role');
    return rows[0].id;
  }

  async function requestCompletionForFundedBooking(offset: number) {
    await db.exec('reset role');
    await db.query(`
      insert into availability_slot (guide_id, start_at, end_at)
      values ($1, date_trunc('hour', now()) + interval '3 days' + $2 * interval '1 hour',
                  date_trunc('hour', now()) + interval '3 days' + ($2 + 1) * interval '1 hour')
    `, [guide, offset]);
    const booking = await createBooking(tourist, offset);
    await session('authenticated', guide);
    await db.query('select public.guide_respond($1, true)', [booking]);
    await session('service_role');
    await db.query("select public.deposit_success($1, 60000, $2, 'TEST')", [booking, `deposit-${offset}`]);
    await session('authenticated', guide);
    await expect(db.query('select public.request_completion($1)', [booking])).rejects.toThrow(/TOO_EARLY/);
    await db.exec('reset role');
    await db.query(`
      update booking set start_at = now() - interval '2 hours', end_at = now() - interval '1 hour' where id = $1
    `, [booking]);
    await session('authenticated', guide);
    await db.query('select public.request_completion($1)', [booking]);
    await db.exec('reset role');
    return booking;
  }

  it('holds overlapping slots only after acceptance and rolls back a partial claim', async () => {
    const first = await createBooking(tourist, 0, 2);
    const second = await createBooking(other, 1, 2);
    expect((await db.query('select state from availability_slot order by start_at')).rows)
      .toEqual(Array(3).fill({ state: 'AVAILABLE' }));

    await session('authenticated', guide);
    await db.query('select public.guide_respond($1, true)', [first]);
    await expect(db.query('select public.guide_respond($1, true)', [second])).rejects.toThrow(/SLOT_UNAVAILABLE/);
    await db.exec('reset role');
    expect((await db.query('select state from availability_slot order by start_at')).rows)
      .toEqual([{ state: 'HOLD' }, { state: 'HOLD' }, { state: 'AVAILABLE' }]);
    expect((await db.query(`
      select payment_status, deposit_deadline between now() + interval '14 minutes' and now() + interval '15 minutes' as full_window
      from booking where id = $1
    `, [first])).rows[0]).toEqual({ payment_status: 'DEPOSIT_PENDING', full_window: true });

    await db.query("update booking set deposit_deadline = now() - interval '1 second' where id = $1", [first]);
    await db.query("update booking set guide_deadline = now() - interval '1 second' where id = $1", [second]);
    await session('service_role');
    await db.query('select public.process_timeouts()');
    await db.exec('reset role');
    expect((await db.query('select cancel_reason from booking order by cancel_reason')).rows)
      .toEqual([{ cancel_reason: 'GUIDE_TIMEOUT' }, { cancel_reason: 'DEPOSIT_TIMEOUT' }]);
    expect((await db.query('select distinct state from availability_slot')).rows).toEqual([{ state: 'AVAILABLE' }]);
  });

  it('snapshots integer money and accepts a provider event once', async () => {
    const booking = await createBooking(tourist, 0, 2);
    await session('authenticated', guide);
    await db.query('select public.guide_respond($1, true)', [booking]);
    const event = `select public.handle_payment_event('deposit-1', 'TEST', $1, 'DEPOSIT', 'SUCCESS', 120001, 'ref-1') as result`;
    await expect(db.query(event, [booking])).rejects.toThrow(/permission denied/);
    await session('service_role');
    await db.query(event, [booking]);
    expect((await db.query(event, [booking])).rows).toEqual([{ result: 'DUPLICATE' }]);
    await db.exec('reset role');
    expect((await db.query(`
      select total_g::int, deposit_d::int, balance_b::int, fee_f::int, status, payment_status
      from booking where id = $1
    `, [booking])).rows).toEqual([{
      total_g: 400002, deposit_d: 120001, balance_b: 280001, fee_f: 48000,
      status: 'CONFIRMED', payment_status: 'DEPOSIT_PAID',
    }]);
    expect((await db.query("select count(*)::int as count from payment_transaction where booking_id = $1 and kind = 'DEPOSIT'", [booking])).rows)
      .toEqual([{ count: 1 }]);
    expect((await db.query("select count(*)::int as count from availability_slot where state = 'BUSY'")).rows)
      .toEqual([{ count: 2 }]);

    await session('authenticated', tourist);
    const view = await db.query('select * from v_tourist_bookings');
    expect(view.rows.length).toBeGreaterThan(0);
    expect(view.fields.map(({ name }) => name).filter(name => /fee|guide_credit/i.test(name))).toEqual([]);
    await expect(db.query('select fee_f from booking')).rejects.toThrow(/permission denied/);
    await expect(db.query("update wallet set balance = 1")).rejects.toThrow(/permission denied/);
    await session('authenticated', other);
    expect((await db.query('select id from v_tourist_bookings where id = $1', [booking])).rows).toEqual([]);
    await db.exec('reset role');
  });

  it('implements the exact cancellation thresholds and full guide refund', async () => {
    const { rows } = await db.query(`
      select c.penalty_rate::float8, c.penalty_amount::int, c.refund_amount::int
      from booking b
      cross join (values
        (1, 'TOURIST'::account_role, interval '48 hours 1 second'),
        (2, 'TOURIST'::account_role, interval '48 hours'),
        (3, 'TOURIST'::account_role, interval '24 hours'),
        (4, 'TOURIST'::account_role, interval '23 hours 59 minutes 59 seconds'),
        (5, 'GUIDE'::account_role, interval '1 hour')
      ) as scenarios(id, actor, remaining)
      cross join lateral public.lb_cancel_calc(b, actor, b.start_at - remaining) c
      where b.status = 'CONFIRMED'
      order by scenarios.id
    `);
    expect(rows).toEqual([
      { penalty_rate: 0, penalty_amount: 0, refund_amount: 120001 },
      { penalty_rate: 0.5, penalty_amount: 60001, refund_amount: 60000 },
      { penalty_rate: 0.5, penalty_amount: 60001, refund_amount: 60000 },
      { penalty_rate: 1, penalty_amount: 120001, refund_amount: 0 },
      { penalty_rate: 0, penalty_amount: 0, refund_amount: 120001 },
    ]);
  });

  it('reserves payout requests and debits once when the admin confirms transfer', async () => {
    await db.query('insert into wallet (guide_id, balance) values ($1, 500000)', [guide]);
    const balance = () => db.query('select balance::int from wallet where guide_id = $1', [guide]);
    const payout = "select public.request_payout_once($1, $2, 'Test bank', 'TEST0001', 'Guide One')::int as id";
    const requestId = '20000000-0000-4000-8000-000000000001';
    const nextId = '20000000-0000-4000-8000-000000000002';
    await session('authenticated', tourist);
    await expect(db.query('select public.wallet_available($1)', [guide])).rejects.toThrow(/FORBIDDEN/);
    await session('authenticated', guide);
    await expect(db.query(payout, [requestId, 199999])).rejects.toThrow(/PAYOUT_MIN/);
    const result = await db.query<{ id: number }>(payout, [requestId, 350000]);
    const { id } = result.rows[0];
    expect((await db.query(payout, [requestId, 350000])).rows).toEqual([{ id }]);
    await expect(db.query(payout, [nextId, 200000])).rejects.toThrow(/PAYOUT_EXCEEDS/);
    await session('authenticated', admin);
    await db.query('select public.admin_approve_payout($1)', [id]);
    await db.exec('reset role');
    expect((await balance()).rows).toEqual([{ balance: 500000 }]);
    await session('authenticated', admin);
    await db.query('select public.admin_complete_payout($1)', [id]);
    await expect(db.query('select public.admin_complete_payout($1)', [id])).rejects.toThrow(/INVALID_STATE/);
    await db.exec('reset role');
    expect((await balance()).rows).toEqual([{ balance: 150000 }]);
  });

  it('preserves legacy sync records while removing anonymous and authenticated access', async () => {
    const directory = '../../../supabase/migrations/';
    for (const name of ['20261110000004_cloud_sync.sql', '20261129000001_disable_cloud_shared_sync.sql']) {
      await db.exec(await readFile(new URL(directory + name, import.meta.url), 'utf8'));
      if (name.startsWith('20261110')) await db.exec("insert into cloud_shared_sync values ('example', '{}')");
    }
    for (const role of ['anon', 'authenticated'] as const) {
      await session(role, tourist);
      await expect(db.query('select key from cloud_shared_sync')).rejects.toThrow(/permission denied/);
      await expect(db.query("insert into cloud_shared_sync values ('example2', '{}')")).rejects.toThrow(/permission denied/);
    }
    await session('service_role');
    expect((await db.query('select key from cloud_shared_sync')).rows).toEqual([{ key: 'example' }]);
    await db.exec('reset role');
  });

  it('keeps KYC objects private and validates attached paths', async () => {
    await db.exec(`
      update local_guide set is_verified = false where id = '${guide}';
    `);
    const migration = new URL('../../../supabase/migrations_v3/20261129000003_private_kyc.sql', import.meta.url);
    await db.exec(await readFile(migration, 'utf8'));
    expect((await db.query("select public from storage.buckets where id = 'kyc-documents'")).rows)
      .toEqual([{ public: false }]);

    const ownPath = `${guide}/identity.pdf`;
    const insertObject = "insert into storage.objects values ('kyc-documents', $1)";
    await session('authenticated', guide);
    await db.query(insertObject, [ownPath]);
    await expect(db.query(insertObject, [`${other}/identity.pdf`])).rejects.toThrow(/row-level security/);
    await expect(db.query("select public.submit_kyc('CCCD', ARRAY[$1])", [`${guide}/missing.pdf`]))
      .rejects.toThrow(/INVALID_KYC_PATH/);
    const submit = "select public.submit_kyc('CCCD', ARRAY[$1]) as id";
    const firstReceipt = await db.query(submit, [ownPath]);
    const retryReceipt = await db.query(submit, [ownPath]);
    expect(retryReceipt.rows).toEqual(firstReceipt.rows);
    expect((await db.query('select name from storage.objects')).rows).toEqual([{ name: ownPath }]);

    for (const role of ['anon', 'authenticated'] as const) {
      await session(role, other);
      expect((await db.query('select name from storage.objects')).rows).toEqual([]);
    }
    await session('authenticated', admin);
    expect((await db.query('select name from storage.objects')).rows).toEqual([{ name: ownPath }]);
    await db.exec('reset role');
    await db.query("update local_guide set is_verified = true where id = $1", [guide]);
  });

  it('authorizes and audits KYC links only for the owner and an administrator', async () => {
    const migration = new URL('../../../supabase/migrations_v3/20261129000006_audited_kyc_links.sql', import.meta.url);
    await db.exec(await readFile(migration, 'utf8'));
    const { rows } = await db.query<{ id: string }>('select id::text from kyc_file where storage_path = $1', [
      `${guide}/identity.pdf`,
    ]);
    const fileId = rows[0].id;
    const authorize = 'select public.authorize_kyc_file_link($1) as path';

    await session('anon');
    await expect(db.query(authorize, [fileId])).rejects.toThrow(/permission denied/);
    await session('authenticated', other);
    expect((await db.query(authorize, [fileId])).rows).toEqual([{ path: null }]);

    for (const actor of [guide, admin]) {
      await session('authenticated', actor);
      expect((await db.query("select name from storage.objects where bucket_id = 'kyc-documents'")).rows).toEqual([]);
      expect((await db.query(authorize, [fileId])).rows).toEqual([{ path: `${guide}/identity.pdf` }]);
      await expect(db.query('select * from kyc_file_access_log')).rejects.toThrow(/permission denied/);
    }

    await session('service_role');
    expect((await db.query('select file_id::text, actor_id from kyc_file_access_log order by id')).rows)
      .toEqual([{ file_id: fileId, actor_id: guide }, { file_id: fileId, actor_id: admin }]);
    await db.exec('reset role');
  });

  it('requires a new cancellation quote when the refund changes before confirmation', async () => {
    const booking = await createBooking(other, 2);
    await session('authenticated', guide);
    await db.query('select public.guide_respond($1, true)', [booking]);
    await session('service_role');
    await db.query("select public.deposit_success($1, 60000, 'cancel-quote-deposit', 'TEST')", [booking]);
    await session('authenticated', other);
    const preview = 'select case_code, penalty_amount::int, refund_amount::int from public.preview_cancellation($1)';
    const confirm = 'select case_code, penalty_amount::int, refund_amount::int from public.confirm_cancellation($1, $2, $3, $4, $5)';
    const before = (await db.query<{ case_code: string; penalty_amount: number; refund_amount: number }>(preview, [booking])).rows[0];
    expect(before).toEqual({ case_code: 'TOURIST_CANCEL', penalty_amount: 0, refund_amount: 60000 });
    await expect(db.query("select public.cancel_booking($1, 'Test cancellation')", [booking])).rejects.toThrow(/permission denied/);

    await db.exec('reset role');
    await db.query("update booking set start_at = now() + interval '36 hours', end_at = now() + interval '37 hours' where id = $1", [booking]);
    await session('authenticated', other);
    await expect(db.query(confirm, [booking, 'Test cancellation', before.case_code, before.penalty_amount, before.refund_amount]))
      .rejects.toThrow(/CANCELLATION_QUOTE_CHANGED/);
    const updated = (await db.query(preview, [booking])).rows;
    expect(updated).toEqual([{ case_code: 'TOURIST_CANCEL', penalty_amount: 30000, refund_amount: 30000 }]);
    expect((await db.query(confirm, [booking, 'Test cancellation', 'TOURIST_CANCEL', 30000, 30000])).rows).toEqual(updated);

    await db.exec('reset role');
    expect((await db.query("select amount::int from payment_transaction where booking_id = $1 and kind = 'REFUND'", [booking])).rows)
      .toEqual([{ amount: 30000 }]);
  });

  it.each([
    { fault: 'GUIDE', offset: 3, forfeited: 0, refund: 60000, net: null },
    { fault: 'TOURIST', offset: 4, forfeited: 20000, refund: 40000, net: 17600 },
  ])('resolves a valid dispute for $fault without collecting the balance', async ({ fault, offset, forfeited, refund, net }) => {
    const booking = await requestCompletionForFundedBooking(offset);
    const file = `${tourist}/${booking}/20000000-0000-4000-8000-000000000001.pdf`;
    const insertObject = "insert into storage.objects values ('dispute-evidence', $1)";
    const listObjects = "select name from storage.objects where bucket_id = 'dispute-evidence' and name = $1";
    const submit = "select public.file_complaint($1, 'Service', 'Test description', $2)::int as id";
    await session('authenticated', other);
    await expect(db.query(insertObject, [file.replace(tourist, other)])).rejects.toThrow(/row-level security/);
    await session('authenticated', tourist);
    await db.query(insertObject, [file]);
    expect((await db.query(listObjects, [file])).rows).toEqual([]);
    await expect(db.query(submit, [booking, [file.replace('0001.pdf', '0002.pdf')]])).rejects.toThrow(/INVALID_DISPUTE_FILE/);
    await expect(db.query(submit, [booking, [file, file]])).rejects.toThrow(/INVALID_DISPUTE_FILE/);
    const complaint = await db.query<{ id: number }>(submit, [booking, [file]]);
    for (const [role, actor, canRead] of [
      ['anon', '', false], ['authenticated', other, false], ['authenticated', guide, true], ['authenticated', admin, true],
    ] as const) {
      await session(role, actor);
      expect((await db.query(listObjects, [file])).rows).toEqual(canRead ? [{ name: file }] : []);
    }
    await session('authenticated', admin);
    await db.query('select public.admin_resolve_dispute($1, $2, $3, $4)', [
      complaint.rows[0].id, fault, forfeited, 'Test verdict',
    ]);
    await db.exec('reset role');
    expect((await db.query('select status, cancel_reason, payment_status from booking where id = $1', [booking])).rows)
      .toEqual([{ status: 'CANCELLED', cancel_reason: 'DISPUTE_RESULT', payment_status: 'REFUND_PENDING' }]);
    expect((await db.query("select kind, amount::int from payment_transaction where booking_id = $1 and kind <> 'DEPOSIT'", [booking])).rows)
      .toEqual([{ kind: 'REFUND', amount: refund }]);
    expect((await db.query('select net_amount::int from wallet_transaction where booking_id = $1', [booking])).rows)
      .toEqual(net === null ? [] : [{ net_amount: net }]);
  });

  it.each([
    { method: 'CASH', offset: 5, net: 36000 },
    { method: 'ONLINE', offset: 6, net: 176001 },
  ])('settles the balance via $method after the tourist deadline', async ({ method, offset, net }) => {
    const booking = await requestCompletionForFundedBooking(offset);
    await db.query("update booking set tourist_deadline = now() - interval '1 second' where id = $1", [booking]);
    await session('service_role');
    await db.query('select public.process_timeouts()');
    await session('authenticated', tourist);
    await expect(db.query("select public.file_complaint($1, 'Service', 'Too late')", [booking]))
      .rejects.toThrow(/COMPLETED_NO_COMPLAINT/);
    await expect(db.query("select public.submit_review($1, 5, 'Too early')", [booking]))
      .rejects.toThrow(/INVALID_STATE/);
    await db.query('select public.choose_balance($1, $2)', [booking, method]);

    if (method === 'CASH') {
      await session('authenticated', guide);
      await db.query('select public.confirm_cash_received($1)', [booking]);
      await expect(db.query('select public.confirm_cash_received($1)', [booking])).rejects.toThrow(/INVALID_STATE/);
    } else {
      await session('service_role');
      await db.query("select public.balance_fail($1, 'balance-failed', 'TEST')", [booking]);
      await db.exec('reset role');
      expect((await db.query('select payment_status from booking where id = $1', [booking])).rows)
        .toEqual([{ payment_status: 'RECONCILIATION_PENDING' }]);
      await session('service_role');
      await db.query("select public.balance_success($1, 140001, 'balance-paid', 'TEST')", [booking]);
    }
    await db.exec('reset role');
    expect((await db.query('select status, payment_status from booking where id = $1', [booking])).rows)
      .toEqual([{ status: 'COMPLETED', payment_status: 'PAID' }]);
    expect((await db.query('select net_amount::int from wallet_transaction where booking_id = $1', [booking])).rows)
      .toEqual([{ net_amount: net }]);
    const beforeReview = await db.query<{ review_count: number }>('select review_count from local_guide where id = $1', [guide]);
    await session('authenticated', guide);
    await expect(db.query('select public.submit_review($1, 5)', [booking])).rejects.toThrow(/FORBIDDEN/);
    await session('authenticated', tourist);
    await expect(db.query('select public.submit_review($1, 0)', [booking])).rejects.toThrow(/VALIDATION/);
    await db.query("select public.submit_review($1, 5, ' Helpful guide. ')", [booking]);
    await expect(db.query('select public.submit_review($1, 4)', [booking])).rejects.toThrow(/REVIEW_EXISTS/);
    expect((await db.query('select has_review from v_tourist_bookings where id = $1', [booking])).rows)
      .toEqual([{ has_review: true }]);
    await session('anon');
    await expect(db.query('select tourist_id, booking_id from review')).rejects.toThrow(/permission denied/);
    expect((await db.query("select (get_guide_public('guide-one')->'reviews'->0) - 'created_at' as review")).rows)
      .toEqual([{ review: { rating: 5, comment: 'Helpful guide.', tourist_name: 'One' } }]);
    await db.exec('reset role');
    expect((await db.query('select rating, comment from review where booking_id = $1', [booking])).rows)
      .toEqual([{ rating: 5, comment: 'Helpful guide.' }]);
    expect((await db.query('select avg_rating::int as avg_rating, review_count from local_guide where id = $1', [guide])).rows)
      .toEqual([{ avg_rating: 5, review_count: beforeReview.rows[0].review_count + 1 }]);
  });

  it('requires confirmed Auth identity and preserves roles on user metadata changes', async () => {
    const signup = '10000000-0000-4000-8000-000000000006';
    const guideSignup = '10000000-0000-4000-8000-000000000007';
    await db.exec(`
      create schema auth;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
    `);
    const migration = new URL('../../../supabase/migrations_v3/20261129000004_verified_auth_profiles.sql', import.meta.url);
    await db.exec(await readFile(migration, 'utf8'));
    await db.exec(await readFile(new URL('../../../supabase/migrations_v3/20261129000008_current_account.sql', import.meta.url), 'utf8'));
    await db.exec(await readFile(new URL('../../../supabase/migrations_v3/20261129000013_password_login.sql', import.meta.url), 'utf8'));
    const accountQuery = 'select * from public.get_current_account()';
    const resolveLogin = 'select public.prepare_password_login($1) as email';

    await db.query('insert into auth.users values ($1, $2, null, $3)', [
      signup, 'New@example.test', JSON.stringify({ full_name: 'New Traveler', role: 'admin', phone: '098 123 4567', locale: 'ja' }),
    ]);
    await session('authenticated', signup);
    expect((await db.query('select public.app_uid() as id')).rows).toEqual([{ id: null }]);
    expect((await db.query(accountQuery)).rows).toEqual([]);
    await expect(db.query(resolveLogin, ['new@example.test'])).rejects.toThrow(/permission denied/);
    await session('service_role');
    expect((await db.query(resolveLogin, ['new@example.test'])).rows).toEqual([{ email: expect.stringMatching(/@invalid\.invalid$/) }]);

    await db.exec('reset role');
    await db.query('update auth.users set email_confirmed_at = now() where id = $1', [signup]);
    expect((await db.query('select role, email, phone, locale from profiles where id = $1', [signup])).rows)
      .toEqual([{ role: 'TOURIST', email: 'new@example.test', phone: '+84981234567', locale: 'ja' }]);
    for (const locale of ['vi', 'en', 'zh-CN', 'ko', 'ja']) {
      await db.query('update profiles set locale = $1 where id = $2', [locale, signup]);
    }

    await db.query('insert into auth.users values ($1, $2, now(), $3)', [
      guideSignup, 'new-guide@example.test', JSON.stringify({ role: 'guide' }),
    ]);
    expect((await db.query('select is_verified from local_guide where id = $1', [guideSignup])).rows)
      .toEqual([{ is_verified: false }]);
    await db.query('update auth.users set email = $2, raw_user_meta_data = $3 where id = $1', [
      signup, 'new-updated@example.test', JSON.stringify({ role: 'guide' }),
    ]);
    await session('authenticated', signup);
    expect((await db.query('select public.app_uid() as id, public.app_role() as role')).rows)
      .toEqual([{ id: signup, role: 'TOURIST' }]);
    expect((await db.query(accountQuery)).rows)
      .toEqual([{ id: signup, role: 'TOURIST', full_name: 'New Traveler' }]);
    await session('service_role');
    expect((await db.query(resolveLogin, ['new-updated@example.test'])).rows).toEqual([{ email: 'new-updated@example.test' }]);
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await db.query(resolveLogin, ['+84981234567'])).rows).toEqual([{ email: 'new-updated@example.test' }]);
    }
    expect((await db.query(resolveLogin, ['+84981234567'])).rows).toEqual([{ email: null }]);
    await db.exec('reset role');
    await db.query("update profiles set status = 'LOCKED' where id = $1", [signup]);
    await session('service_role');
    expect((await db.query(resolveLogin, ['new-updated@example.test'])).rows).toEqual([{ email: expect.stringMatching(/@invalid\.invalid$/) }]);
    await session('authenticated', signup);
    expect((await db.query('select public.app_uid() as id, public.app_role() as role')).rows)
      .toEqual([{ id: null, role: null }]);
    expect((await db.query(accountQuery)).rows).toEqual([]);
    await db.exec('reset role');
  });
});
