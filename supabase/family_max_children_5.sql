-- Höchstens 5 Kinderprofile je Familie (vorher 8). Entscheidung der Nutzerin, 07.12.2026.
-- Bestehende Profile bleiben; nur neue werden ab 5 abgelehnt.
CREATE OR REPLACE FUNCTION public.family_add_child(p_family uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare mid uuid;
begin
  if not public.ew_is_parent_of(p_family) then raise exception 'not_parent'; end if;
  if (select count(*) from public.family_members where family_id = p_family and role = 'child') >= 5 then raise exception 'too_many_children'; end if;
  insert into public.family_members (family_id, role) values (p_family, 'child') returning id into mid;
  return mid;
end $function$;
