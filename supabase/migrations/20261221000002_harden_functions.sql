-- Trigger functions are never meant to be called through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_role() from public, anon, authenticated;
revoke execute on function public.log_order_status() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
alter function public.touch_updated_at() set search_path = public;

-- Admin report: signed-in only (the function itself also checks is_admin()).
revoke execute on function public.top_selling(int, int) from public, anon;

-- Keep extensions out of the API schema.
create schema if not exists extensions;
alter extension pg_trgm set schema extensions;
