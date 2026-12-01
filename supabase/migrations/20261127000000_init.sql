create extension if not exists pg_trgm with schema extensions;

create type public.source_type as enum ('website', 'youtube', 'tiktok');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.visibility as enum ('private', 'friends', 'public');
create type public.friendship_status as enum ('pending', 'accepted');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text,
  image_url text,
  source_url text not null,
  source_type public.source_type not null,
  servings int not null default 4 check (servings between 1 and 99),
  prep_time int check (prep_time >= 0),
  cook_time int check (cook_time >= 0),
  total_time int check (total_time >= 0),
  difficulty public.difficulty,
  ingredients jsonb not null,
  instructions jsonb not null,
  tags text[] not null default '{}',
  visibility public.visibility not null default 'private',
  search_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index recipes_owner_id_idx on public.recipes (owner_id);
create index recipes_created_at_idx on public.recipes (created_at desc);
create index recipes_tags_idx on public.recipes using gin (tags);
create index recipes_search_text_idx on public.recipes using gin (search_text extensions.gin_trgm_ops);

create table public.bring_links (
  token uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '24 hours'
);

create index bring_links_expires_at_idx on public.bring_links (expires_at);

create table public.recipe_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index recipe_imports_user_created_idx on public.recipe_imports (user_id, created_at desc);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status public.friendship_status not null default 'pending',
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);

create unique index friendships_pair_idx on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee_idx on public.friendships (addressee_id);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(new.email, '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger recipes_set_updated_at
  before update on public.recipes
  for each row execute function public.set_updated_at();

create function public.set_search_text() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.search_text := lower(concat_ws(' ',
    new.title,
    array_to_string(new.tags, ' '),
    (select string_agg(item ->> 'name', ' ') from jsonb_array_elements(new.ingredients) as item)
  ));
  return new;
end $$;

create trigger recipes_set_search_text
  before insert or update of title, tags, ingredients on public.recipes
  for each row execute function public.set_search_text();

create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a))
  )
$$;

create function public.can_read_recipe(r public.recipes) returns boolean
language sql stable security definer set search_path = '' as $$
  select r.visibility = 'public'
      or r.owner_id = (select auth.uid())
      or (r.visibility = 'friends' and public.are_friends((select auth.uid()), r.owner_id))
$$;

create function public.find_user_by_email(email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.users where lower(auth.users.email) = lower(trim(find_user_by_email.email)) limit 1
$$;

create function public.create_bring_link(recipe uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target public.recipes;
  new_token uuid;
begin
  if auth.uid() is null then raise exception 'UNAUTHORIZED'; end if;
  select * into target from public.recipes where id = recipe;
  if not found or not public.can_read_recipe(target) then raise exception 'NOT_FOUND'; end if;
  delete from public.bring_links where expires_at < now();
  insert into public.bring_links (recipe_id, created_by) values (recipe, auth.uid()) returning token into new_token;
  return new_token;
end $$;

create function public.get_recipe_by_bring_token(token uuid) returns setof public.recipes
language sql stable security definer set search_path = '' as $$
  select r.* from public.recipes r
  join public.bring_links l on l.recipe_id = r.id
  where l.token = get_recipe_by_bring_token.token and l.expires_at > now()
$$;

create function public.consume_import_quota() returns int
language plpgsql security definer set search_path = '' as $$
declare
  used int;
begin
  if auth.uid() is null then raise exception 'UNAUTHORIZED'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  select count(*) into used from public.recipe_imports
   where user_id = auth.uid() and created_at > now() - interval '24 hours';
  if used >= 10 then raise exception 'QUOTA_EXCEEDED'; end if;
  insert into public.recipe_imports (user_id) values (auth.uid());
  return 10 - used - 1;
end $$;

create function public.import_quota_remaining() returns int
language sql stable security definer set search_path = '' as $$
  select greatest(0, 10 - count(*)::int) from public.recipe_imports
  where user_id = auth.uid() and created_at > now() - interval '24 hours'
$$;

create function public.visible_tags(max_count int default 30) returns setof text
language sql stable security invoker set search_path = '' as $$
  select tag from (
    select unnest(tags) as tag from public.recipes
  ) t
  group by tag
  order by count(*) desc, tag
  limit max_count
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
grant execute on function public.can_read_recipe(public.recipes) to anon, authenticated;
grant execute on function public.find_user_by_email(text) to authenticated;
grant execute on function public.create_bring_link(uuid) to authenticated;
grant execute on function public.get_recipe_by_bring_token(uuid) to anon, authenticated;
grant execute on function public.consume_import_quota() to authenticated;
grant execute on function public.import_quota_remaining() to authenticated;
grant execute on function public.visible_tags(int) to authenticated;

alter table public.profiles enable row level security;
alter table public.recipes enable row level security;
alter table public.bring_links enable row level security;
alter table public.recipe_imports enable row level security;
alter table public.friendships enable row level security;

create policy "profiles are readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "users update their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "recipes are readable when allowed" on public.recipes
  for select to anon, authenticated using (public.can_read_recipe(recipes));
create policy "owners insert recipes" on public.recipes
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owners update recipes" on public.recipes
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owners delete recipes" on public.recipes
  for delete to authenticated using (owner_id = (select auth.uid()));

create policy "parties read friendships" on public.friendships
  for select to authenticated using ((select auth.uid()) in (requester_id, addressee_id));
create policy "users send friend requests" on public.friendships
  for insert to authenticated with check (requester_id = (select auth.uid()) and status = 'pending');
create policy "addressees accept requests" on public.friendships
  for update to authenticated using (addressee_id = (select auth.uid())) with check (status = 'accepted');
create policy "parties delete friendships" on public.friendships
  for delete to authenticated using ((select auth.uid()) in (requester_id, addressee_id));

revoke update on public.friendships from anon, authenticated;
grant update (status) on public.friendships to authenticated;
revoke update on public.recipes from anon, authenticated;
grant update (visibility, title, description, tags) on public.recipes to authenticated;
revoke all on public.bring_links, public.recipe_imports from anon, authenticated;
