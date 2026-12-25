-- Run inside: begin; <pending migration>; <this file>; rollback;  (nothing is kept)
create temp table results (n serial, name text, pass boolean, detail text);
create function pg_temp.check_as(name text, who text, uid text, q text, expect text) returns void language plpgsql as $$
declare got text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', nullif(uid, ''), 'role', who)::text, true);
  execute format('set local role %I', who);
  begin
    execute q into got;
    got := coalesce(got, 'none');
  exception when others then got := 'denied: ' || sqlstate;
  end;
  reset role;
  insert into results (name, pass, detail) values (name, split_part(got, ':', 1) = expect, got);
end $$;

insert into auth.users (id, email) values
  ('a1a1a1a1-0000-4000-8000-000000000001', 'admin@test.invalid'),
  ('b2b2b2b2-0000-4000-8000-000000000002', 'reader@test.invalid');
insert into public.user_roles (user_id, role) values ('a1a1a1a1-0000-4000-8000-000000000001', 'admin');
insert into public.privacy_acceptances (user_id, policy_version) values ('a1a1a1a1-0000-4000-8000-000000000001', '1.0');
insert into public.books (id, title, slug, status) values
  ('00000000-0000-0000-0000-00000000b001', 'Published', 'zz-test-published', 'published'),
  ('00000000-0000-0000-0000-00000000b002', 'Draft', 'zz-test-draft', 'draft');
insert into public.book_editions (book_id, language, storage_path, file_size, page_count, status, license)
  values ('00000000-0000-0000-0000-00000000b001', 'en', 'test/a.pdf', 1, 1, 'published', 'test');

select pg_temp.check_as(t.n, t.w, t.u, t.q, t.e) from (values
 ('guest sees published only','anon','', $q$select count(*) from public.books where slug like 'zz-test-%'$q$, '1'),
 ('guest cannot see unconsented profile','anon','', $q$select count(*) from public.profiles where id='b2b2b2b2-0000-4000-8000-000000000002'$q$, '0'),
 ('guest cannot read file path','anon','', $q$select storage_path from public.book_editions limit 1$q$, 'denied'),
 ('reader cannot edit profile before consent','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$with u as (update public.profiles set biography='x' where id=auth.uid() returning 1) select count(*) from u$q$, '0'),
 ('reader accepts policy','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$with i as (insert into public.privacy_acceptances (user_id,policy_version) values (auth.uid(),'1.0') returning 1) select count(*) from i$q$, '1'),
 ('reader edits profile after consent','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$with u as (update public.profiles set biography='x' where id=auth.uid() returning 1) select count(*) from u$q$, '1'),
 ('reader cannot add a book','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$insert into public.books (title,slug) values ('x','zz-test-x') returning 'added'$q$, 'denied'),
 ('reader cannot become admin','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$insert into public.user_roles (user_id,role) values (auth.uid(),'admin') returning 'added'$q$, 'denied'),
 ('reader cannot list file paths','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$select count(*) from public.admin_edition_files('00000000-0000-0000-0000-00000000b001')$q$, 'denied'),
 ('reader cannot report a draft','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$insert into public.book_reports (user_id,book_id,reason) values (auth.uid(),'00000000-0000-0000-0000-00000000b002','test') returning 'added'$q$, 'denied'),
 ('reader rates a book','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$insert into public.reviews (user_id,book_id,rating) values (auth.uid(),'00000000-0000-0000-0000-00000000b001',4) returning 'added'$q$, 'added'),
 ('guest sees average rating','anon','', $q$select average_rating from public.book_ratings where book_id='00000000-0000-0000-0000-00000000b001'$q$, '4.00'),
 ('admin adds a book','authenticated','a1a1a1a1-0000-4000-8000-000000000001', $q$insert into public.books (title,slug) values ('x','zz-test-y') returning 'added'$q$, 'added'),
 ('admin lists file paths','authenticated','a1a1a1a1-0000-4000-8000-000000000001', $q$select count(*) from public.admin_edition_files('00000000-0000-0000-0000-00000000b001')$q$, '1'),
 ('admin cannot block self','authenticated','a1a1a1a1-0000-4000-8000-000000000001', $q$insert into public.user_blocks (user_id,reason) values (auth.uid(),'t') returning 'added'$q$, 'denied'),
 ('admin blocks a reader','authenticated','a1a1a1a1-0000-4000-8000-000000000001', $q$insert into public.user_blocks (user_id,reason) values ('b2b2b2b2-0000-4000-8000-000000000002','t') returning 'added'$q$, 'added'),
 ('blocked reader cannot favorite','authenticated','b2b2b2b2-0000-4000-8000-000000000002', $q$insert into public.favorites (user_id,book_id) values (auth.uid(),'00000000-0000-0000-0000-00000000b001') returning 'added'$q$, 'denied')
) as t(n,w,u,q,e);
select name, pass, detail from results order by n;
