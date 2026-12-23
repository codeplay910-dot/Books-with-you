create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text check (char_length(avatar_url) <= 500),
  biography text check (char_length(biography) <= 1000),
  preferred_language text not null default 'en' check (preferred_language in ('en','ru')),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 300),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  publication_year int check (publication_year between 0 and 2100),
  publisher text,
  cover_path text,
  status text not null default 'draft' check (status in ('draft','published')),
  featured boolean not null default false,
  search tsvector generated always as (setweight(to_tsvector('simple', title),'A') || setweight(to_tsvector('simple', description),'B')) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index books_search_idx on public.books using gin (search);
create index books_published_idx on public.books (created_at desc) where status = 'published';

create table public.authors (id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 1 and 200), biography text, created_at timestamptz not null default now());
create table public.book_authors (book_id uuid not null references public.books(id) on delete cascade, author_id uuid not null references public.authors(id) on delete restrict, primary key (book_id, author_id));
create index on public.book_authors (author_id);
create table public.categories (id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), description text, created_at timestamptz not null default now());
create table public.book_categories (book_id uuid not null references public.books(id) on delete cascade, category_id uuid not null references public.categories(id) on delete restrict, primary key (book_id, category_id));
create index on public.book_categories (category_id);

create table public.book_editions (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  language text not null check (language in ('en','ru','uz')),
  storage_path text not null unique,
  file_size bigint not null check (file_size > 0 and file_size <= 52428800),
  page_count int not null check (page_count > 0),
  status text not null default 'draft' check (status in ('draft','published')),
  license text not null check (char_length(license) > 0),
  copyright_holder text,
  created_at timestamptz not null default now(),
  unique (book_id, language),
  unique (id, book_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  rating smallint check (rating between 1 and 5),
  review_text text check (char_length(review_text) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, book_id),
  check (rating is not null or review_text is not null)
);
create index on public.reviews (book_id, created_at desc);

create table public.favorites (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, book_id uuid not null references public.books(id) on delete cascade, created_at timestamptz not null default now(), unique (user_id, book_id));
create index on public.favorites (book_id);

create table public.reading_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  edition_id uuid not null,
  last_read_page int not null default 1 check (last_read_page >= 1),
  total_pages int not null check (total_pages >= 1),
  progress_percentage numeric(5,2) generated always as (round(last_read_page * 100.0 / total_pages, 2)) stored,
  reading_duration_seconds int not null default 0 check (reading_duration_seconds >= 0),
  last_opened_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, edition_id),
  foreign key (edition_id, book_id) references public.book_editions(id, book_id) on delete cascade,
  check (last_read_page <= total_pages)
);
create index on public.reading_history (user_id, last_opened_at desc);
create index on public.reading_history (edition_id, book_id);
create index on public.reading_history (book_id);

create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, role text not null check (role in ('admin')), created_at timestamptz not null default now(), unique (user_id, role));
create table public.user_blocks (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, blocked_by uuid references public.profiles(id) on delete set null, reason text not null, created_at timestamptz not null default now(), expires_at timestamptz);
create index on public.user_blocks (user_id);
create index on public.user_blocks (blocked_by);
create table public.privacy_acceptances (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, policy_version text not null, accepted_at timestamptz not null default now(), unique (user_id, policy_version));
create table public.admin_audit_logs (id uuid primary key default gen_random_uuid(), admin_user_id uuid references public.profiles(id) on delete set null, action text not null, resource_type text not null, resource_id text, metadata jsonb not null default '{}', created_at timestamptz not null default now());
create index on public.admin_audit_logs (created_at desc);
create index on public.admin_audit_logs (admin_user_id);
create table public.homepage_sections (id uuid primary key default gen_random_uuid(), title text not null, section_type text not null check (section_type in ('recommended','popular','top_rated','recent','categories','featured')), display_order int not null default 0, is_active boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.book_reports (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, book_id uuid not null references public.books(id) on delete cascade, reason text not null check (char_length(reason) between 3 and 1000), status text not null default 'open' check (status in ('open','resolved','dismissed')), created_at timestamptz not null default now());
create index on public.book_reports (user_id);
create index on public.book_reports (book_id);
create table public.review_reports (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, review_id uuid not null references public.reviews(id) on delete cascade, reason text not null check (char_length(reason) between 3 and 1000), status text not null default 'open' check (status in ('open','resolved','dismissed')), created_at timestamptz not null default now(), unique (user_id, review_id));
create index on public.review_reports (review_id);
create table public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, type text not null check (type in ('new_book','new_edition','announcement','admin','account')), title text not null, body text not null default '', read_at timestamptz, created_at timestamptz not null default now());
create index on public.notifications (user_id, created_at desc);
create table public.notification_preferences (user_id uuid primary key references public.profiles(id) on delete cascade, new_books boolean not null default true, new_editions boolean not null default true, announcements boolean not null default true, updated_at timestamptz not null default now());
