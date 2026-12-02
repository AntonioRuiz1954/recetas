-- =============================================================
--  Base de datos de "Mis recetas"
--  Pega TODO este texto en Supabase > SQL Editor > New query
--  y pulsa "Run". Solo hay que hacerlo una vez.
--  Puedes usar el mismo proyecto de Supabase que "Mis libros":
--  esto crea una tabla nueva y no toca tus libros.
-- =============================================================

create table if not exists public.recetas (
  id            bigint generated always as identity primary key,
  user_id       uuid not null default auth.uid()
                references auth.users (id) on delete cascade,
  titulo        text not null,
  categoria     text,
  enlace        text,
  -- Ruta de la foto dentro del almacén "fotos-recetas"
  foto          text,
  -- Grupos de ingredientes: [{"nombre": "Para la salsa", "ingredientes": ["Cebolla", "Pimiento"]}]
  grupos        jsonb not null default '[]'::jsonb,
  elaboracion   text,
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now()
);

create index if not exists recetas_user_id_idx on public.recetas (user_id);

create or replace function public.recetas_marcar_actualizado()
returns trigger language plpgsql as $$
begin
  new.actualizado := now();
  return new;
end;
$$;

drop trigger if exists recetas_actualizado on public.recetas;
create trigger recetas_actualizado
  before update on public.recetas
  for each row execute function public.recetas_marcar_actualizado();

-- ---------------------------------------------------------------
--  Seguridad: cada usuario solo ve y toca SUS recetas.
-- ---------------------------------------------------------------
alter table public.recetas enable row level security;

drop policy if exists "ver mis recetas"     on public.recetas;
drop policy if exists "crear mis recetas"   on public.recetas;
drop policy if exists "editar mis recetas"  on public.recetas;
drop policy if exists "borrar mis recetas"  on public.recetas;

create policy "ver mis recetas" on public.recetas
  for select to authenticated using (user_id = (select auth.uid()));
create policy "crear mis recetas" on public.recetas
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "editar mis recetas" on public.recetas
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "borrar mis recetas" on public.recetas
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.recetas from anon;
grant select, insert, update, delete on public.recetas to authenticated;

-- ---------------------------------------------------------------
--  Fotos: un almacén privado. Cada usuario solo puede ver y
--  subir fotos dentro de su propia carpeta.
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('fotos-recetas', 'fotos-recetas', false)
on conflict (id) do nothing;

drop policy if exists "ver mis fotos de recetas"     on storage.objects;
drop policy if exists "subir mis fotos de recetas"   on storage.objects;
drop policy if exists "cambiar mis fotos de recetas" on storage.objects;
drop policy if exists "borrar mis fotos de recetas"  on storage.objects;

create policy "ver mis fotos de recetas" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos-recetas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "subir mis fotos de recetas" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos-recetas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "cambiar mis fotos de recetas" on storage.objects
  for update to authenticated
  using (bucket_id = 'fotos-recetas' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "borrar mis fotos de recetas" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos-recetas' and (storage.foldername(name))[1] = (select auth.uid())::text);
