-- psql shortcuts for acting as each invented person. Include with \ir _people.sql
-- Supabase puts the signed-in user's id in the request; auth.uid() reads it back.
\set admin_a  'reset role; set request.jwt.claim.sub = ''a0000000-0000-4000-8000-000000000001''; set role authenticated;'
\set tutor_a1 'reset role; set request.jwt.claim.sub = ''a0000000-0000-4000-8000-000000000002''; set role authenticated;'
\set tutor_a2 'reset role; set request.jwt.claim.sub = ''a0000000-0000-4000-8000-000000000003''; set role authenticated;'
\set admin_b  'reset role; set request.jwt.claim.sub = ''b0000000-0000-4000-8000-000000000001''; set role authenticated;'
\set tutor_b  'reset role; set request.jwt.claim.sub = ''b0000000-0000-4000-8000-000000000002''; set role authenticated;'
\set parent   'reset role; set request.jwt.claim.sub = ''c0000000-0000-4000-8000-000000000001''; set role authenticated;'
\set outsider 'reset role; set request.jwt.claim.sub = ''c0000000-0000-4000-8000-000000000002''; set role authenticated;'
\set anon     'reset role; set request.jwt.claim.sub = ''''; set role anon;'
\set owner    'reset role; set request.jwt.claim.sub = '''';'
