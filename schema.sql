-- Padel Battle: database. Køres én gang i Supabase SQL Editor.
-- Tabellerne er lukkede. Al adgang går gennem de to funktioner nederst.
create table if not exists public.pb_groups(
  id bigint generated always as identity primary key,
  view_code text unique not null,
  edit_hash text not null,
  rev bigint not null default 0
);
create table if not exists public.pb_docs(
  group_id bigint not null references public.pb_groups(id) on delete cascade,
  id text not null,
  rev bigint not null,
  data jsonb not null,
  changed_at timestamptz not null default now(),
  primary key(group_id,id)
);
create index if not exists pb_docs_rev on public.pb_docs(group_id,rev);
alter table public.pb_groups enable row level security;
alter table public.pb_docs enable row level security;
revoke all on public.pb_groups,public.pb_docs from anon,authenticated;

-- Læs alt, der er ændret siden sidst. Kræver følg-koden.
create or replace function public.pb_read(p_view text,p_since bigint default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare g public.pb_groups;
begin
  select * into g from public.pb_groups where view_code=p_view;
  if not found then return jsonb_build_object('ok',false,'error','link'); end if;
  return jsonb_build_object('ok',true,'rev',g.rev,'docs',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'rev',d.rev,'data',d.data) order by d.rev) from public.pb_docs d where d.group_id=g.id and d.rev>p_since),'[]'::jsonb));
end $$;

-- Gem ét dokument. Kræver taste-nøglen. Er det ændret af en anden i mellemtiden,
-- skrives intet, og den nyeste udgave sendes tilbage, så appen kan flette.
create or replace function public.pb_save(p_view text,p_key text,p_id text,p_rev bigint,p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' as $$
declare g public.pb_groups; d public.pb_docs; n bigint;
begin
  select * into g from public.pb_groups where view_code=p_view for update;
  if not found or p_key is null or g.edit_hash<>encode(sha256(convert_to(p_key,'UTF8')),'hex') then return jsonb_build_object('ok',false,'error','key'); end if;
  if p_id is null or p_id!~'^[a-z0-9]{3,40}$' or p_data is null or jsonb_typeof(p_data)<>'object' or length(p_data::text)>150000 then return jsonb_build_object('ok',false,'error','data'); end if;
  select * into d from public.pb_docs where group_id=g.id and id=p_id;
  if found and d.rev<>coalesce(p_rev,0) then return jsonb_build_object('ok',false,'error','conflict','rev',d.rev,'data',d.data); end if;
  if not found and (select count(*) from public.pb_docs where group_id=g.id)>=10000 then return jsonb_build_object('ok',false,'error','full'); end if;
  n:=g.rev+1;
  update public.pb_groups set rev=n where id=g.id;
  insert into public.pb_docs(group_id,id,rev,data) values(g.id,p_id,n,p_data)
    on conflict(group_id,id) do update set rev=n,data=excluded.data,changed_at=now();
  return jsonb_build_object('ok',true,'rev',n);
end $$;
revoke all on function public.pb_read(text,bigint),public.pb_save(text,text,text,bigint,jsonb) from public;
grant execute on function public.pb_read(text,bigint),public.pb_save(text,text,text,bigint,jsonb) to anon,authenticated;
