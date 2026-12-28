-- VYVRO SHOP OS : Phase 1 foundation
-- Supabase > SQL Editor > New query > poora paste karein > Run (sirf ek baar)
begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  is_super_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40),
  name text not null check (length(trim(name)) between 2 and 80),
  business_type text not null default '',
  tagline text not null default '',
  logo_url text,
  banner_url text,
  brand_color text not null default '#1f2937' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  whatsapp text not null default '',
  phone text not null default '',
  address text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','staff')),
  created_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  store_id uuid references public.stores(id) on delete set null,
  actor_id uuid,
  action text not null,
  created_at timestamptz not null default now()
);

-- Helper functions
create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false)
$$;

create function public.is_store_member(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members where store_id = sid and user_id = auth.uid())
$$;

create function public.is_store_owner(sid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.store_members
                 where store_id = sid and user_id = auth.uid() and role = 'owner')
$$;

-- Naya signup hote hi profile bane
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

insert into public.profiles (id) select id from auth.users;

-- Store badalne par time aur log
create function public.on_store_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.updated_at := now(); end if;
  insert into public.activity_logs (store_id, actor_id, action)
  values (new.id, auth.uid(), case when tg_op = 'INSERT' then 'store_created' else 'store_updated' end);
  return new;
end $$;

create trigger store_created after insert on public.stores
for each row execute function public.on_store_change();
create trigger store_updated before update on public.stores
for each row execute function public.on_store_change();

-- Sirf Vyvro (Super Admin) wale kaam
create function public.create_store(p_slug text, p_name text, p_business_type text default '')
returns uuid language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  if not public.is_super_admin() then raise exception 'Only Super Admin'; end if;
  insert into public.stores (slug, name, business_type)
  values (lower(trim(p_slug)), trim(p_name), p_business_type) returning id into sid;
  return sid;
end $$;

create function public.assign_store_owner(p_store uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if not public.is_super_admin() then raise exception 'Only Super Admin'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'Is email se koi signup nahi hai'; end if;
  insert into public.store_members (store_id, user_id, role) values (p_store, uid, 'owner')
  on conflict (store_id, user_id) do update set role = 'owner';
  insert into public.activity_logs (store_id, actor_id, action) values (p_store, auth.uid(), 'owner_assigned');
end $$;

create function public.admin_set_store(p_store uuid, p_slug text, p_active boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then raise exception 'Only Super Admin'; end if;
  update public.stores set slug = lower(trim(p_slug)), is_active = p_active where id = p_store;
  if not found then raise exception 'Store nahi mila'; end if;
end $$;

-- Permissions: pehle sab band, phir zaroorat bhar kholo
revoke all on public.profiles, public.stores, public.store_members, public.activity_logs from anon, authenticated;

grant select on public.stores to anon, authenticated;
-- Dukaandaar sirf ye columns badal sakta hai (slug aur is_active nahi)
grant update (name, business_type, tagline, logo_url, banner_url, brand_color, whatsapp, phone, address)
  on public.stores to authenticated;
grant select on public.profiles, public.store_members, public.activity_logs to authenticated;
grant update (full_name) on public.profiles to authenticated;

revoke execute on function public.create_store(text,text,text), public.assign_store_owner(uuid,text),
  public.admin_set_store(uuid,text,boolean), public.handle_new_user(), public.on_store_change() from public, anon, authenticated;
grant execute on function public.create_store(text,text,text), public.assign_store_owner(uuid,text),
  public.admin_set_store(uuid,text,boolean) to authenticated;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.activity_logs enable row level security;

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_super_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy stores_public_read on public.stores for select to anon using (is_active);
create policy stores_user_read on public.stores for select to authenticated
  using (is_active or public.is_store_member(id) or public.is_super_admin());
create policy stores_update on public.stores for update to authenticated
  using ((is_active and public.is_store_owner(id)) or public.is_super_admin())
  with check ((is_active and public.is_store_owner(id)) or public.is_super_admin());

create policy members_read on public.store_members for select to authenticated
  using (public.is_store_member(store_id) or public.is_super_admin());

create policy logs_read on public.activity_logs for select to authenticated
  using (public.is_super_admin());

commit;
