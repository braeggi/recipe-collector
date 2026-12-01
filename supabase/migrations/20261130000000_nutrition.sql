alter table public.recipes
  add column nutrition jsonb,
  add constraint recipes_nutrition_object check (nutrition is null or jsonb_typeof(nutrition) = 'object');

grant insert (nutrition) on public.recipes to authenticated;
