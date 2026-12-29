-- Additive only: two new tables, nothing existing is changed.
create table public.reading_shelves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  shelf text not null check (shelf in ('want','reading','done')),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id));
create index on public.reading_shelves (book_id);
create table public.reading_days (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  primary key (user_id, day));
alter table public.reading_shelves enable row level security;
alter table public.reading_days enable row level security;
revoke all on public.reading_shelves, public.reading_days from anon, authenticated;
grant select, delete on public.reading_shelves to authenticated;
grant insert (user_id, book_id, shelf), update (shelf, updated_at) on public.reading_shelves to authenticated;
grant select on public.reading_days to authenticated;
grant insert (user_id, day) on public.reading_days to authenticated;
create policy own_read on public.reading_shelves for select to authenticated using (user_id = (select auth.uid()));
create policy own_insert on public.reading_shelves for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_act()) and private.is_published(book_id));
create policy own_update on public.reading_shelves for update to authenticated using (user_id = (select auth.uid()) and (select private.can_act())) with check (user_id = (select auth.uid()));
create policy own_delete on public.reading_shelves for delete to authenticated using (user_id = (select auth.uid()));
create policy own_read on public.reading_days for select to authenticated using (user_id = (select auth.uid()));
-- One day of slack covers every time zone; older days cannot be filled in afterwards.
create policy own_insert on public.reading_days for insert to authenticated with check (user_id = (select auth.uid()) and (select private.can_act()) and day between current_date - 1 and current_date + 1);
