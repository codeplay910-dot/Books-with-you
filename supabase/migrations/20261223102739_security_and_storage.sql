create schema if not exists private;
grant usage on schema private to anon, authenticated;

create function private.current_policy_version() returns text language sql immutable set search_path = '' as $$ select '1.0' $$;
create function private.is_user_blocked() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_blocks where user_id = (select auth.uid()) and (expires_at is null or expires_at > now())) $$;
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin') and not private.is_user_blocked() $$;
create function private.has_accepted_privacy_policy() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.privacy_acceptances where user_id = (select auth.uid()) and policy_version = private.current_policy_version()) $$;
create function private.can_act() returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and private.has_accepted_privacy_policy() and not private.is_user_blocked() $$;
create function private.is_published(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.books where id = b and status = 'published') $$;

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, 'reader_' || substr(replace(new.id::text,'-',''),1,20),
    coalesce(nullif(left(new.raw_user_meta_data->>'full_name',80),''),'Reader'),
    left(new.raw_user_meta_data->>'avatar_url',500));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','books','reviews','reading_history','homepage_sections','notification_preferences'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

create function private.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if private.is_admin() then
    insert into public.admin_audit_logs (admin_user_id, action, resource_type, resource_id, metadata)
    values ((select auth.uid()), lower(tg_op), tg_table_name, coalesce(r->>'id', r->>'book_id'), r - 'search');
  end if;
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['books','authors','book_authors','categories','book_categories','book_editions','reviews','user_blocks','homepage_sections','book_reports','review_reports','notifications'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()', t);
  end loop;
end $$;

-- Initial administrator. Run by the project owner from the SQL editor after the first Google sign-in.
create function private.provision_initial_admin() returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  select u.id into uid from auth.users u
  where lower(u.email) = 'abdumutalpolatov@gmail.com' and u.email_confirmed_at is not null
    and exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'google'
                and lower(i.identity_data->>'email') = 'abdumutalpolatov@gmail.com');
  if uid is null then return 'not provisioned: no confirmed Google account for this email yet'; end if;
  insert into public.user_roles (user_id, role) values (uid, 'admin') on conflict do nothing;
  insert into public.admin_audit_logs (admin_user_id, action, resource_type, resource_id) values (uid, 'provision', 'user_roles', uid::text);
  return 'admin provisioned';
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_policy_version(), private.is_user_blocked(), private.is_admin(), private.has_accepted_privacy_policy(), private.can_act(), private.is_published(uuid) to anon, authenticated;

-- RLS on everything; privileges are granted explicitly
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

grant select on public.profiles, public.books, public.authors, public.book_authors, public.categories, public.book_categories, public.reviews, public.homepage_sections to anon, authenticated;
grant select (id, book_id, language, file_size, page_count, status, license, copyright_holder, created_at) on public.book_editions to anon, authenticated;
grant insert, update, delete on public.books, public.authors, public.book_authors, public.categories, public.book_categories, public.book_editions, public.homepage_sections, public.user_blocks to authenticated;
grant update (username, display_name, avatar_url, biography, preferred_language, is_public) on public.profiles to authenticated;
grant select on public.favorites, public.reading_history, public.user_roles, public.user_blocks, public.privacy_acceptances, public.admin_audit_logs, public.book_reports, public.review_reports, public.notifications, public.notification_preferences to authenticated;
grant insert (user_id, book_id, rating, review_text), update (rating, review_text), delete on public.reviews to authenticated;
grant insert (user_id, book_id), delete on public.favorites to authenticated;
grant insert (user_id, book_id, edition_id, last_read_page, total_pages, reading_duration_seconds, last_opened_at), update (last_read_page, total_pages, reading_duration_seconds, last_opened_at), delete on public.reading_history to authenticated;
grant insert (user_id, policy_version) on public.privacy_acceptances to authenticated;
grant insert (user_id, book_id, reason), update (status) on public.book_reports to authenticated;
grant insert (user_id, review_id, reason), update (status) on public.review_reports to authenticated;
grant insert (user_id, type, title, body), update (read_at) on public.notifications to authenticated;
grant insert, update (new_books, new_editions, announcements) on public.notification_preferences to authenticated;

create policy read on public.profiles for select using (is_public or id = (select auth.uid()) or (select private.is_admin()));
create policy own_update on public.profiles for update to authenticated using (id = (select auth.uid()) and not (select private.is_user_blocked())) with check (id = (select auth.uid()));
create policy read on public.books for select using (status = 'published' or (select private.is_admin()));
create policy read on public.authors for select using (true);
create policy read on public.categories for select using (true);
create policy read on public.book_authors for select using (private.is_published(book_id) or (select private.is_admin()));
create policy read on public.book_categories for select using (private.is_published(book_id) or (select private.is_admin()));
create policy read on public.book_editions for select using ((status = 'published' and private.is_published(book_id)) or (select private.is_admin()));
create policy read on public.homepage_sections for select using (is_active or (select private.is_admin()));
do $$ declare t text; begin
  foreach t in array array['books','authors','book_authors','categories','book_categories','book_editions','homepage_sections','user_blocks'] loop
    execute format('create policy admin_insert on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy admin_update on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

create policy read on public.reviews for select using (private.is_published(book_id) or user_id = (select auth.uid()) or (select private.is_admin()));
create policy own_insert on public.reviews for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_act()) and private.is_published(book_id));
create policy own_update on public.reviews for update to authenticated using (user_id = (select auth.uid()) and (select private.can_act())) with check (user_id = (select auth.uid()));
create policy remove on public.reviews for delete to authenticated using ((user_id = (select auth.uid()) and (select private.can_act())) or (select private.is_admin()));

create policy own_read on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.favorites for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_act()) and private.is_published(book_id));
create policy own_delete on public.favorites for delete to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.reading_history for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.reading_history for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_act()) and private.is_published(book_id));
create policy own_update on public.reading_history for update to authenticated using (user_id = (select auth.uid()) and (select private.can_act())) with check (user_id = (select auth.uid()));
create policy own_delete on public.reading_history for delete to authenticated using (user_id = (select auth.uid()));

create policy read on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.user_blocks for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy read on public.privacy_acceptances for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy own_insert on public.privacy_acceptances for insert to authenticated with check (user_id = (select auth.uid()) and policy_version = private.current_policy_version());
create policy admin_read on public.admin_audit_logs for select to authenticated using ((select private.is_admin()));

create policy read on public.book_reports for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy own_insert on public.book_reports for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_act()));
create policy admin_update on public.book_reports for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy read on public.review_reports for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy own_insert on public.review_reports for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_act()));
create policy admin_update on public.review_reports for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy own_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy own_update on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy admin_insert on public.notifications for insert to authenticated with check ((select private.is_admin()));
create policy own_all on public.notification_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars','avatars', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('covers','covers', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('books','books', false, 52428800, array['application/pdf']);
create policy avatars_own_select on storage.objects for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_own_insert on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.can_act()));
create policy avatars_own_update on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.can_act())) with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_own_delete on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy admin_files on storage.objects for all to authenticated using (bucket_id in ('covers','books') and (select private.is_admin())) with check (bucket_id in ('covers','books') and (select private.is_admin()));
