-- Let guests submit part requests and trade applications directly (no service-role key needed).
-- Rows are write-only for guests: they can insert, but only admins (or the owner) can read.

create policy "anyone can submit a part request" on public.part_requests
  for insert to anon, authenticated
  with check (status = 'new' and quoted_price is null and admin_notes is null and (user_id is null or user_id = auth.uid()));

create policy "anyone can apply for trade" on public.trade_applications
  for insert to anon, authenticated
  with check (status = 'pending' and (user_id is null or user_id = auth.uid()));

-- Photos of old parts: guests may upload (not read) into the private bucket, images only, max 5 MB.
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif']
 where id = 'part-request-photos';

update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif']
 where id = 'product-images';

create policy "anyone can upload a request photo" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'part-request-photos');
