-- The site has no report screen yet, so the unlimited insert path is closed until it does.
revoke insert (user_id, reason, book_id) on public.book_reports from authenticated;
revoke insert (user_id, reason, review_id) on public.review_reports from authenticated;
-- A reader needs one photo (two while replacing it); five leaves room for failed cleanups.
create function private.avatar_count() returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects where bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text $$;
grant execute on function private.avatar_count() to authenticated;
create policy avatars_limit on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'avatars' or private.avatar_count() < 5);
