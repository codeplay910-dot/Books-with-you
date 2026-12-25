-- Additive: no table, column or row is dropped or rewritten.

create function private.profile_consented(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.privacy_acceptances where user_id = u and policy_version = private.current_policy_version()) $$;
create function private.is_admin_user(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = u and role = 'admin') $$;
revoke execute on function private.profile_consented(uuid), private.is_admin_user(uuid) from public;
grant execute on function private.profile_consented(uuid), private.is_admin_user(uuid) to anon, authenticated;

-- BWY-08: a profile is public only after its owner accepted the policy
alter policy read on public.profiles using (
  (is_public and private.profile_consented(id)) or id = (select auth.uid()) or (select private.is_admin()));

-- BWY-12: consent before profile edits; administrators cannot be blocked
create policy consent_required on public.profiles as restrictive for update to authenticated
  using ((select private.has_accepted_privacy_policy()));
create policy no_admin_block_insert on public.user_blocks as restrictive for insert to authenticated
  with check (not private.is_admin_user(user_id));
create policy no_admin_block_update on public.user_blocks as restrictive for update to authenticated
  using (true) with check (not private.is_admin_user(user_id));

-- BWY-19: reports only for published content
create policy published_only on public.book_reports as restrictive for insert to authenticated
  with check (private.is_published(book_id));
create policy published_only on public.review_reports as restrictive for insert to authenticated
  with check (exists (select 1 from public.reviews r where r.id = review_id and private.is_published(r.book_id)));

-- BWY-09: administrators need file paths to replace or remove PDFs
create function public.admin_edition_files(p_book uuid)
returns table (edition_id uuid, language text, storage_path text, status text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query select e.id, e.language, e.storage_path, e.status from public.book_editions e where e.book_id = p_book;
end $$;
revoke execute on function public.admin_edition_files(uuid) from public, anon;
grant execute on function public.admin_edition_files(uuid) to authenticated;

-- Average rating for the catalogue; RLS of the caller applies
create view public.book_ratings with (security_invoker = true) as
  select book_id, round(avg(rating), 2) as average_rating, count(rating) as rating_count
  from public.reviews group by book_id;
revoke all on public.book_ratings from anon, authenticated;
grant select on public.book_ratings to anon, authenticated;
