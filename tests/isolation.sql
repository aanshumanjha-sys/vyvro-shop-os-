\set ON_ERROR_STOP on
insert into auth.users (id,email) values
 ('00000000-0000-0000-0000-000000000001','admin@t.in'),
 ('00000000-0000-0000-0000-00000000000a','a@t.in'),
 ('00000000-0000-0000-0000-00000000000b','b@t.in');
update public.profiles set is_super_admin = true where id='00000000-0000-0000-0000-000000000001';

create function public.expect_fail(q text, label text) returns text language plpgsql as $$
begin execute q; raise exception 'FAIL (chal gaya): %', label;
exception when insufficient_privilege or raise_exception or check_violation then
  if sqlerrm like 'FAIL%' then raise; end if; return 'PASS ' || label; end $$;
create function public.expect(ok boolean, label text) returns text language plpgsql as $$
begin if ok is not true then raise exception 'FAIL: %', label; end if; return 'PASS ' || label; end $$;

set role authenticated; set test.uid='00000000-0000-0000-0000-000000000001';
select create_store('jewellery','Store A'), create_store('clothing','Store B') \gset x_
select assign_store_owner(id,'a@t.in') from stores where slug='jewellery';
select assign_store_owner(id,'b@t.in') from stores where slug='clothing';

set test.uid='00000000-0000-0000-0000-00000000000a';
update stores set name='A naya' where slug='jewellery';
update stores set name='HACK' where slug='clothing';
select expect((select name from stores where slug='jewellery')='A naya', 'owner A apni dukaan badal sakta hai');
select expect((select name from stores where slug='clothing')='Store B', 'owner A, store B nahi badal sakta');
select expect((select count(*) from store_members)=1, 'owner A ko sirf apne members dikhte hain');
select expect((select count(*) from profiles)=1, 'owner A ko sirf apni profile dikhti hai');
select expect((select count(*) from activity_logs)=0, 'owner A ko logs nahi dikhte');
select expect_fail($q$update profiles set is_super_admin=true$q$, 'owner khud Super Admin nahi ban sakta');
select expect_fail($q$update stores set is_active=false$q$, 'owner is_active nahi badal sakta');
select expect_fail($q$update stores set slug='nayaslug'$q$, 'owner slug nahi badal sakta');
select expect_fail($q$select create_store('hack','Hack')$q$, 'owner store nahi bana sakta');
select expect_fail($q$insert into store_members select id, auth.uid(), 'owner' from stores$q$, 'owner khud ko member nahi bana sakta');

set test.uid='00000000-0000-0000-0000-000000000001';
select admin_set_store(id,'clothing',false) from stores where slug='clothing';

set role anon; set test.uid='';
select expect((select count(*) from stores)=1, 'public ko sirf active store dikhta hai');
select expect_fail($q$select * from profiles$q$, 'public profiles nahi padh sakta');
select expect_fail($q$select * from store_members$q$, 'public members nahi padh sakta');
select expect_fail($q$update stores set name='x'$q$, 'public kuch nahi badal sakta');
select expect_fail($q$select create_store('anon','Anon')$q$, 'public store nahi bana sakta');

set role authenticated; set test.uid='00000000-0000-0000-0000-00000000000b';
update stores set name='B band me' where slug='clothing';
select expect((select name from stores where slug='clothing')='Store B', 'band store ka owner edit nahi kar sakta');
