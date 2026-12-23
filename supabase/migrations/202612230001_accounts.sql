begin;
create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 name text not null
);
create table public.calendars (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid unique not null references public.profiles on delete cascade,
 name text not null,
 revision bigint not null default 0
);
create table public.calendar_members (
 calendar_id uuid references public.calendars on delete cascade,
 user_id uuid references public.profiles on delete cascade,
 role text not null check(role in ('reader','editor')),
 primary key(calendar_id,user_id)
);
create table public.calendar_invites (
 token uuid primary key default gen_random_uuid(),
 calendar_id uuid not null references public.calendars on delete cascade,
 email text not null check(length(email) between 3 and 320),
 role text not null check(role in ('reader','editor')),
 expires_at timestamptz not null default now()+interval '7 days',
 unique(calendar_id,email)
);
create table public.schedule_rules (
 calendar_id uuid references public.calendars on delete cascade,
 item_key text, data jsonb not null, primary key(calendar_id,item_key)
);
create table public.shift_adjustments (like public.schedule_rules including all);
create table public.events (like public.schedule_rules including all);
alter table public.shift_adjustments add foreign key(calendar_id) references public.calendars on delete cascade;
alter table public.events add foreign key(calendar_id) references public.calendars on delete cascade;
create table public.leaves (
 calendar_id uuid references public.calendars on delete cascade,
 item_key text, primary key(calendar_id,item_key)
);

create function public.my_role(cid uuid) returns text language sql stable security definer set search_path='' as $$
 select case when c.owner_id=auth.uid() then 'owner' else m.role end
 from public.calendars c left join public.calendar_members m on m.calendar_id=c.id and m.user_id=auth.uid()
 where c.id=cid
$$;
do $$
declare t text;
begin
 foreach t in array array['profiles','calendars','calendar_members','calendar_invites','schedule_rules','shift_adjustments','events','leaves'] loop
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public,anon,authenticated',t);
   execute format('grant select on public.%I to authenticated',t);
 end loop;
 foreach t in array array['schedule_rules','shift_adjustments','events','leaves'] loop
   execute format('create policy access on public.%I for select to authenticated using(public.my_role(calendar_id) is not null)',t);
 end loop;
end $$;
create policy personal on public.profiles for select to authenticated using(id=auth.uid());
create policy accessible on public.calendars for select to authenticated using(public.my_role(id) is not null);
create policy members on public.calendar_members for select to authenticated using(user_id=auth.uid() or public.my_role(calendar_id)='owner');
create policy invites on public.calendar_invites for select to authenticated using(public.my_role(calendar_id)='owner');

create function public.initialize_account() returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); username text; cid uuid;
begin
 select coalesce(nullif(raw_user_meta_data->>'full_name',''),split_part(email,'@',1)) into username
 from auth.users where id=uid and email_confirmed_at is not null;
 if username is null then raise exception 'invalid_account'; end if;
 insert into public.profiles values(uid,username) on conflict(id) do update set name=excluded.name;
 insert into public.calendars(owner_id,name) values(uid,'Agenda de '||username) on conflict(owner_id) do nothing;
 select id into cid from public.calendars where owner_id=uid;
 return cid;
end $$;

create function public.read_agenda(cid uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',revision,'role',public.my_role(id),'agenda', jsonb_build_object(
 'rules',coalesce((select jsonb_agg(data order by item_key) from public.schedule_rules where calendar_id=cid),'[]'),
 'events',coalesce((select jsonb_agg(data order by data->>'start') from public.events where calendar_id=cid),'[]'),
 'adjustments',coalesce((select jsonb_agg(data) from public.shift_adjustments where calendar_id=cid),'[]'),
 'leaves',coalesce((select jsonb_agg(item_key) from public.leaves where calendar_id=cid),'[]')))
 from public.calendars where id=cid
$$;

-- Serialize writes per calendar. A stale snapshot can never overwrite another edit.
create function public.save_agenda(cid uuid, expected bigint, agenda jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare version bigint; field text;
begin
 select revision into version from public.calendars where id=cid for update;
 if coalesce(public.my_role(cid),'') not in ('owner','editor') then raise exception 'access_denied'; end if;
 if expected is distinct from version then raise exception 'stale_agenda'; end if;
 foreach field in array array['rules','events','adjustments','leaves'] loop
   if jsonb_typeof(agenda->field) is distinct from 'array' then raise exception 'invalid_agenda'; end if;
 end loop;
 delete from public.schedule_rules where calendar_id=cid;
 delete from public.events where calendar_id=cid;
 delete from public.shift_adjustments where calendar_id=cid;
 delete from public.leaves where calendar_id=cid;
 insert into public.schedule_rules select cid,r->>'date',r from jsonb_array_elements(agenda->'rules') r;
 insert into public.events select cid,e->>'id',e from jsonb_array_elements(agenda->'events') e;
 insert into public.shift_adjustments select cid,a->>'key',a from jsonb_array_elements(agenda->'adjustments') a;
 insert into public.leaves select cid,l from jsonb_array_elements_text(agenda->'leaves') l;
 update public.calendars set revision=revision+1 where id=cid;
 return version+1;
end $$;

create function public.share_agenda(cid uuid, recipient text, permission text) returns uuid
language plpgsql security definer set search_path='' as $$
declare link uuid;
begin
 if public.my_role(cid) is distinct from 'owner' then raise exception 'access_denied'; end if;
 recipient:=lower(trim(recipient));
 if recipient is null or position('@' in recipient)<2 or exists(select from auth.users where id=auth.uid() and lower(email)=recipient) then raise exception 'invalid_email'; end if;
 insert into public.calendar_invites(calendar_id,email,role) values(cid,recipient,permission)
 on conflict(calendar_id,email) do update set token=gen_random_uuid(),role=excluded.role,expires_at=excluded.expires_at returning token into link;
 return link;
end $$;
create function public.accept_invite(link uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare invitation public.calendar_invites;
begin
 delete from public.calendar_invites i where token=link and expires_at>now()
 and exists(select from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and lower(u.email)=i.email)
 returning * into invitation;
 if not found then raise exception 'invalid_invite'; end if;
 insert into public.calendar_members values(invitation.calendar_id,auth.uid(),invitation.role)
 on conflict(calendar_id,user_id) do update set role=excluded.role;
 return invitation.calendar_id;
end $$;
create function public.manage_access(cid uuid, target uuid, action text) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.my_role(cid) is distinct from 'owner' then raise exception 'access_denied'; end if;
 if action='cancel' then delete from public.calendar_invites where calendar_id=cid and token=target;
 elsif action='remove' then delete from public.calendar_members where calendar_id=cid and user_id=target;
 else update public.calendar_members set role=action where calendar_id=cid and user_id=target;
 end if;
end $$;
create function public.list_members(cid uuid) returns table(user_id uuid,email text,role text)
language sql stable security definer set search_path='' as $$
 select m.user_id,u.email::text,m.role from public.calendar_members m join auth.users u on u.id=m.user_id
 where m.calendar_id=cid and public.my_role(cid)='owner'
$$;
do $$
declare f regprocedure;
begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on p.pronamespace=n.oid
 where n.nspname='public' and p.proname in ('my_role','initialize_account','read_agenda','save_agenda','share_agenda','accept_invite','manage_access','list_members') loop
   execute format('revoke execute on function %s from public,anon',f);
   execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
alter publication supabase_realtime add table public.calendars;
commit;
