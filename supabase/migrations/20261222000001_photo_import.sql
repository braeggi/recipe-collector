alter type public.source_type add value if not exists 'photo';

alter table public.recipes
  alter column source_url drop not null,
  add column source_title text,
  add constraint recipes_source_title_length check (char_length(source_title) <= 300),
  add constraint recipes_source_url_required check (source_url is not null or source_type::text = 'photo');

grant insert (source_title) on public.recipes to authenticated;
