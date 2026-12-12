-- Pokreni u Supabase → SQL Editor (projekat "portfolio").
-- Pravi tabelu za recenzije knjiga; svako može da čita i dodaje, niko ne može da menja ni briše.

create table if not exists public.book_reviews (
  id          bigint generated always as identity primary key,
  book_id     integer      not null,               -- Gutenberg ID knjige
  name        text         not null check (char_length(name) between 1 and 40),
  stars       smallint     not null check (stars between 1 and 5),
  text        text         not null check (char_length(text) between 1 and 300),
  created_at  timestamptz  not null default now()
);

create index if not exists book_reviews_book_id_idx on public.book_reviews (book_id, created_at desc);

alter table public.book_reviews enable row level security;

drop policy if exists "reviews are public" on public.book_reviews;
create policy "reviews are public"
  on public.book_reviews for select
  to anon, authenticated
  using (true);

drop policy if exists "anyone can add a review" on public.book_reviews;
create policy "anyone can add a review"
  on public.book_reviews for insert
  to anon, authenticated
  with check (
    char_length(name) between 1 and 40
    and char_length(text) between 1 and 300
    and stars between 1 and 5
  );

grant select, insert on public.book_reviews to anon, authenticated;
