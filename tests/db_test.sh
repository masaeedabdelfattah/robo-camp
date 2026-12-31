#!/usr/bin/env bash
# Database tests: schema, rules, RLS and concurrent scanning.
# Usage: DB=robotest ./tests/db_test.sh   (needs a local PostgreSQL superuser; creates and drops $DB)
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${DB:-robotest}
dropdb --if-exists "$DB"; createdb "$DB"
q() { psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -tA "$@"; }
for f in tests/local_supabase_stub.sql supabase/0{1,2,3}_*.sql; do q -f "$f" >/dev/null 2>&1 || { echo "FAILED loading $f"; q -f "$f"; exit 1; }; done

ADMIN=11111111-1111-1111-1111-111111111111; ORG=22222222-2222-2222-2222-222222222222
q -c "insert into auth.users values ('$ADMIN','admin@example.com'),('$ORG','organizer@example.com')"
q -f supabase/04_add_staff.sql >/dev/null

as() { local role=$1 uid=$2; shift 2; q -c "set role $role; set request.jwt.claims='{\"sub\":\"$uid\"}'; $*"; }
pass=0; ok() { if [[ "$2" == *"$3"* ]]; then pass=$((pass+1)); echo "  ok  $1"; else echo "FAIL  $1: got [$2] want [$3]"; exit 1; fi; }
err() { as "$@" 2>&1 || true; }
REG="select public.register_member('Sara Ali','Sara@Example.com','+20 100 123 4567','Cairo University','university')"

r=$(as anon "" "$REG"); ok "registration gives RB-000001" "$r" "RB-000001"
ok "duplicate email (any case) rejected" "$(err anon "" "${REG/Sara@/sara@}")" "EMAIL_EXISTS"
ok "rejected duplicate consumes no ID" "$(q -c "select last_value from public.member_no_seq")" "1"
ok "invalid input rejected" "$(err anon "" "select public.register_member('x','bad','1','u','university')")" "INVALID_INPUT"
ok "anon cannot read members" "$(err anon "" "select * from public.members")" "permission denied"
ok "anon cannot check in" "$(err anon "" "select public.check_in('RB-000001',true)")" "permission denied"
ok "stranger cannot check in" "$(err authenticated 33333333-3333-3333-3333-333333333333 "select public.check_in('1',true)")" "NOT_AUTHORIZED"
ok "organizer sees no members" "$(as authenticated $ORG "select count(*) from public.members")" "0"
ok "organizer cannot edit attendance" "$(err authenticated $ORG "select public.set_attendance(gen_random_uuid(),1,true)")" "NOT_AUTHORIZED"
ok "organizer cannot insert directly" "$(err authenticated $ORG "insert into public.attendance(member_id,day_no,method) values (gen_random_uuid(),1,'qr')")" "permission denied"
ok "no event today" "$(as authenticated $ORG "select public.check_in('RB-000001',true)")" "no_event_today"
q -c "update public.event_days set event_date = public.event_today() + (day_no - 2)"   # today = day 2
TOKEN=$(q -c "select qr_token from public.members where member_no=1")
ok "forged QR rejected" "$(as authenticated $ORG "select public.check_in('RB1:00000000-0000-0000-0000-000000000000')")" "invalid"
ok "bare member ID is not a valid QR" "$(as authenticated $ORG "select public.check_in('RB-000001')")" "invalid"

# 20 devices scan the same badge at the same moment.
tmp=$(mktemp -d)
for i in $(seq 20); do as authenticated $ORG "select public.check_in('RB1:$TOKEN')->>'status'" >"$tmp/$i" & done; wait
ok "20 parallel scans → 1 success" "$(cat "$tmp"/* | grep -c success)" "1"
ok "                  → 19 duplicates" "$(cat "$tmp"/* | grep -c duplicate)" "19"
ok "one row stored for day 2" "$(q -c "select count(*)||':'||min(day_no) from public.attendance")" "1:2"

ok "member ID is permanent" "$(err authenticated $ADMIN "update public.members set member_code='RB-9'")" "permission denied"
ok "immutable even for owner" "$(q -c "update public.members set member_code='RB-9'" 2>&1 || true)" "IDENTITY_IMMUTABLE"
MID=$(q -c "select id from public.members where member_no=1")
as authenticated $ADMIN "select public.set_attendance('$MID',1,true)" >/dev/null
ok "admin can add a correction" "$(q -c "select count(*) from public.attendance")" "2"
as authenticated $ADMIN "select public.set_attendance('$MID',1,false)" >/dev/null
ok "admin can remove it, audited" "$(q -c "select count(*) from public.attendance_audit")" "3"
ok "public stats work" "$(as anon "" "select public.public_stats()")" '"members": 1'
echo "All $pass database tests passed."
rm -rf "$tmp"; dropdb "$DB"
