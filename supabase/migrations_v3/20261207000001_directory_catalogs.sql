insert into public.khu_vuc (code, name_vi, name_en) values
  ('hai-chau', 'Hải Châu', 'Hai Chau'),
  ('son-tra', 'Sơn Trà', 'Son Tra'),
  ('ngu-hanh-son', 'Ngũ Hành Sơn', 'Ngu Hanh Son'),
  ('lien-chieu', 'Liên Chiểu', 'Lien Chieu'),
  ('thanh-khe', 'Thanh Khê', 'Thanh Khe'),
  ('cam-le', 'Cẩm Lệ', 'Cam Le'),
  ('hoa-vang', 'Hòa Vang', 'Hoa Vang')
on conflict (code) do nothing;

insert into public.ngon_ngu (code, name_vi, name_en) values
  ('vi', 'Tiếng Việt', 'Vietnamese'), ('en', 'Tiếng Anh', 'English'),
  ('ja', 'Tiếng Nhật', 'Japanese'), ('ko', 'Tiếng Hàn', 'Korean'),
  ('zh', 'Tiếng Trung', 'Chinese'), ('fr', 'Tiếng Pháp', 'French')
on conflict (code) do nothing;

insert into public.chuyen_mon (code, name_vi, name_en) values
  ('food', 'Ẩm thực', 'Food'),
  ('culture', 'Lịch sử và văn hóa', 'History and culture'),
  ('photography', 'Chụp ảnh', 'Photography'),
  ('nature', 'Biển và thiên nhiên', 'Beaches and nature'),
  ('nightlife', 'Về đêm', 'Nightlife'),
  ('shopping', 'Mua sắm', 'Shopping'),
  ('family', 'Gia đình', 'Family')
on conflict (code) do nothing;
