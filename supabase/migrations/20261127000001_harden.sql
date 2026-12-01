alter table public.recipes
  add constraint recipes_source_url_http check (source_url ~* '^https?://'),
  add constraint recipes_image_url_http check (image_url is null or image_url ~* '^https?://'),
  add constraint recipes_json_arrays check (jsonb_typeof(ingredients) = 'array' and jsonb_typeof(instructions) = 'array');

revoke insert on public.recipes from anon, authenticated;
grant insert (
  owner_id, title, description, image_url, source_url, source_type, servings,
  prep_time, cook_time, total_time, difficulty, ingredients, instructions, tags, visibility
) on public.recipes to authenticated;

revoke execute on function public.are_friends(uuid, uuid) from authenticated;

create function public.can_see_profile(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select target = (select auth.uid())
    or exists (
      select 1 from public.friendships f
      where (f.requester_id = (select auth.uid()) and f.addressee_id = target)
         or (f.addressee_id = (select auth.uid()) and f.requester_id = target)
    )
    or exists (
      select 1 from public.recipes r
      where r.owner_id = target and public.can_read_recipe(r)
    )
$$;

revoke execute on function public.can_see_profile(uuid) from public, anon, authenticated;
grant execute on function public.can_see_profile(uuid) to authenticated;

drop policy "profiles are readable by signed-in users" on public.profiles;
create policy "profiles are readable when related" on public.profiles
  for select to authenticated using (public.can_see_profile(id));

create or replace function public.set_search_text() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.search_text := lower(concat_ws(' ',
    new.title,
    array_to_string(new.tags, ' '),
    case when jsonb_typeof(new.ingredients) = 'array' then
      (select string_agg(item ->> 'name', ' ') from jsonb_array_elements(new.ingredients) as item)
    end
  ));
  return new;
end $$;
