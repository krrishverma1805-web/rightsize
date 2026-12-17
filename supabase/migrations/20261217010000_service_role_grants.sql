-- Grant the server (service_role) exactly what the app uses.
--
-- The first migration revoked EXECUTE on the functions from PUBLIC so the
-- public anon key can't call them. New Supabase projects don't give
-- service_role its own grants by default, so that also locked the server out
-- ("permission denied for function hit_rate_limit"). The grants are now explicit
-- and minimal: rate_limits and llm_spend are only reached through the
-- security-definer functions, so service_role gets no direct access to them.

grant usage on schema public to service_role;

grant select, insert on public.reports to service_role;
grant insert on public.leads to service_role;

grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.reserve_llm_spend(numeric, numeric) to service_role;
grant execute on function public.settle_llm_spend(numeric, numeric) to service_role;
