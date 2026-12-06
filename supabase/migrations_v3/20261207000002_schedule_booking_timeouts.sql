-- The scheduler lives alongside bookings and continues when the web client closes.
create extension if not exists pg_cron;
set local role postgres;
select cron.schedule(
  'localbuddy-booking-timeouts',
  '* * * * *',
  'select public.process_timeouts();'
);
