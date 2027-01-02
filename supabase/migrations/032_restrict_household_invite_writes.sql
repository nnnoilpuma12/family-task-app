-- Browser clients can rename their own household under the existing RLS policy.
-- Creation and invite issuance go through the existing SECURITY DEFINER RPCs.
revoke insert, update on table public.households from public, anon, authenticated;
grant update (name) on table public.households to authenticated;

-- The join RPC validates the code itself. No client needs the legacy verifier.
revoke execute on function public.verify_invite_code(text)
  from public, anon, authenticated;
