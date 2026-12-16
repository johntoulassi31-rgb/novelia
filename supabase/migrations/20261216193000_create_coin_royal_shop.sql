-- Boutique Royale Stelloria : catalogue, inventaire et dépenses de Coins.
begin;
create table if not exists public.novelia_coin_shop_items (
  code text primary key check (code ~ '^[a-z0-9_]{3,50}$'),
  name text not null check (length(name) between 2 and 80),
  description text not null check (length(description) between 2 and 300),
  category text not null check (category in ('theme','font','badge')),
  price integer not null check (price > 0),
  icon text not null default '✦',
  theme_value text,
  font_value text,
  badge_id text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((category='theme' and theme_value in ('dark','sepia','light') and font_value is null and badge_id is null)
    or (category='font' and font_value in ('Georgia, Times New Roman, serif','Arial, sans-serif','Times New Roman, serif','Verdana, sans-serif','Tahoma, sans-serif','Trebuchet MS, sans-serif') and theme_value is null and badge_id is null)
    or (category='badge' and badge_id is not null and theme_value is null and font_value is null))
);
create table if not exists public.novelia_coin_shop_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_code text not null references public.novelia_coin_shop_items(code) on delete restrict,
  price_paid integer not null check (price_paid > 0),
  created_at timestamptz not null default now(),
  unique(user_id,item_code)
);
alter table public.novelia_coin_shop_items enable row level security;
alter table public.novelia_coin_shop_purchases enable row level security;
revoke all on public.novelia_coin_shop_items from public;
revoke all on public.novelia_coin_shop_purchases from public,anon,authenticated;
grant select on public.novelia_coin_shop_items to anon,authenticated;
grant select on public.novelia_coin_shop_purchases to authenticated;
drop policy if exists "Public can view active coin shop items" on public.novelia_coin_shop_items;
create policy "Public can view active coin shop items" on public.novelia_coin_shop_items for select to anon,authenticated using (active=true);
drop policy if exists "Members view their own coin shop purchases" on public.novelia_coin_shop_purchases;
create policy "Members view their own coin shop purchases" on public.novelia_coin_shop_purchases for select to authenticated using (user_id=(select auth.uid()));
insert into public.novelia_badge_catalog(id,name,description,icon,category,threshold)
values ('shop_royal_reader','Lecteur royal','Badge exclusif obtenu dans la Boutique Royale.','👑','lecteur',1),
('shop_star_reader','Étoile des pages','Badge exclusif obtenu dans la Boutique Royale.','🌟','lecteur',1)
on conflict(id) do nothing;
insert into public.novelia_coin_shop_items(code,name,description,category,price,icon,theme_value,font_value,badge_id) values
('theme_sepia','Papier ancien','Un confort de lecture chaleureux, aux tons sépia.','theme',75,'📜','sepia',null,null),
('theme_light','Clarté royale','Un thème clair et lumineux pour tes lectures.','theme',75,'☀️','light',null,null),
('theme_dark','Nuit étoilée','Le thème sombre Stelloria pour lire en douceur.','theme',75,'🌙','dark',null,null),
('font_arial','Typographie moderne','Une police simple et nette pour le lecteur.','font',45,'✒️',null,'Arial, sans-serif',null),
('font_georgia','Typographie classique','Une police littéraire élégante pour tes romans.','font',45,'📖',null,'Georgia, Times New Roman, serif',null),
('badge_royal_reader','Lecteur royal','Un badge exclusif à afficher parmi tes distinctions.','badge',120,'👑',null,null,'shop_royal_reader'),
('badge_star_reader','Étoile des pages','Un badge collector pour les passionnés de lecture.','badge',160,'🌟',null,null,'shop_star_reader')
on conflict(code) do update set name=excluded.name,description=excluded.description,category=excluded.category,price=excluded.price,icon=excluded.icon,theme_value=excluded.theme_value,font_value=excluded.font_value,badge_id=excluded.badge_id,active=true;
create or replace function public.novelia_coin_shop_purchase(p_item_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid := (select auth.uid()); v_item public.novelia_coin_shop_items%rowtype; v_balance bigint; v_new_balance bigint; v_purchase_id uuid;
begin
 if v_user is null then raise exception 'Connecte-toi pour acheter.'; end if;
 if coalesce(public.novelia_is_suspended(),false) then raise exception 'Ton compte ne peut pas effectuer cet achat.'; end if;
 select * into v_item from public.novelia_coin_shop_items where code=p_item_code and active=true;
 if not found then raise exception 'Cet article n’est plus disponible.'; end if;
 if exists(select 1 from public.novelia_coin_shop_purchases where user_id=v_user and item_code=v_item.code) then
  select balance into v_balance from public.novelia_coin_wallets where user_id=v_user;
  return jsonb_build_object('ok',true,'already_owned',true,'balance',coalesce(v_balance,0),'item_code',v_item.code);
 end if;
 select balance into v_balance from public.novelia_coin_wallets where user_id=v_user for update;
 if not found then raise exception 'Ton portefeuille de Coins est introuvable.'; end if;
 if v_balance < v_item.price then raise exception 'Solde insuffisant. Il te manque des Coins.'; end if;
 update public.novelia_coin_wallets set balance=balance-v_item.price,updated_at=now() where user_id=v_user returning balance into v_new_balance;
 insert into public.novelia_coin_shop_purchases(user_id,item_code,price_paid) values(v_user,v_item.code,v_item.price) returning id into v_purchase_id;
 insert into public.novelia_coin_transactions(user_id,amount,transaction_type,description,idempotency_key,balance_after)
 values(v_user,-v_item.price,'shop_purchase','Achat Boutique Royale : '||v_item.name,'shop:'||v_user::text||':'||v_item.code,v_new_balance);
 if v_item.category='badge' then
  insert into public.novelia_user_badges(user_id,badge_id) values(v_user,v_item.badge_id) on conflict(user_id,badge_id) do nothing;
 end if;
 return jsonb_build_object('ok',true,'already_owned',false,'balance',v_new_balance,'item_code',v_item.code,'purchase_id',v_purchase_id);
end; $$;
revoke all on function public.novelia_coin_shop_purchase(text) from public,anon;
grant execute on function public.novelia_coin_shop_purchase(text) to authenticated;
create or replace function public.novelia_coin_shop_equip(p_item_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user uuid := (select auth.uid()); v_item public.novelia_coin_shop_items%rowtype;
begin
 if v_user is null then raise exception 'Connecte-toi pour utiliser tes articles.'; end if;
 select i.* into v_item from public.novelia_coin_shop_items i join public.novelia_coin_shop_purchases p on p.item_code=i.code and p.user_id=v_user where i.code=p_item_code and i.active=true;
 if not found then raise exception 'Tu ne possèdes pas cet article.'; end if;
 if v_item.category='theme' then
  insert into public.novelia_reader_preferences(user_id,theme) values(v_user,v_item.theme_value)
  on conflict(user_id) do update set theme=excluded.theme,updated_at=now();
 elsif v_item.category='font' then
  insert into public.novelia_reader_preferences(user_id,font_family) values(v_user,v_item.font_value)
  on conflict(user_id) do update set font_family=excluded.font_family,updated_at=now();
 else raise exception 'Ce badge est automatiquement ajouté à tes distinctions.';
 end if;
 return jsonb_build_object('ok',true,'item_code',v_item.code,'category',v_item.category);
end; $$;
revoke all on function public.novelia_coin_shop_equip(text) from public,anon;
grant execute on function public.novelia_coin_shop_equip(text) to authenticated;
commit;
