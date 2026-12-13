-- Consolidated reference of the live TSPDC backend-hardening migrations.
-- Applied in Supabase migration history on 2026-12-13 (versions 20261213130757 through 20261213132626).
-- Apply only after the portal base schema and existing library/journal helper functions exist.
begin;
alter table public.tspdc_docs enable row level security;

CREATE OR REPLACE FUNCTION private.tspdc_staff_has_mod(p_mod text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(auth.jwt() ->> 'aal','') = 'aal2'
     and nullif(lower(coalesce(auth.jwt() ->> 'email','')),'') is not null
     and exists (
       select 1 from public.tspdc_docs d
       where d.collection='staff'
         and lower(d.id)=lower(coalesce(auth.jwt() ->> 'email',''))
         and jsonb_typeof(d.data -> 'mods')='array'
         and (d.data -> 'mods') ? p_mod
     );
$function$;

CREATE OR REPLACE FUNCTION private.tspdc_staff_can_attendance(p_data jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_staff jsonb;
  v_first jsonb;
  v_course text := btrim(coalesce(p_data ->> 'course',''));
  v_subject text := btrim(coalesce(p_data ->> 'subject',''));
begin
  if private.tspdc_level() >= 2 then return true; end if;
  if not private.tspdc_staff_has_mod('att')
     or jsonb_typeof(p_data) <> 'object'
     or v_course = '' or v_subject = ''
     or jsonb_typeof(p_data -> 'roster') <> 'array'
     or jsonb_array_length(p_data -> 'roster') = 0 then
    return false;
  end if;

  select d.data into v_staff
  from public.tspdc_docs d
  where d.collection='staff'
    and lower(d.id)=lower(coalesce(auth.jwt() ->> 'email',''))
  limit 1;

  select st.data into v_first
  from jsonb_array_elements_text(p_data -> 'roster') r(roll)
  join public.tspdc_docs st on st.collection='students' and st.id=r.roll
  limit 1;
  if v_first is null then return false; end if;

  return exists (
    select 1
    from jsonb_array_elements(coalesce(v_staff -> 'asg','[]'::jsonb)) a(value)
    where a.value ->> 'c' = v_course
      and a.value ->> 's' = v_subject
      and not exists (
        select 1
        from jsonb_array_elements_text(p_data -> 'roster') r(roll)
        left join public.tspdc_docs st
          on st.collection='students' and st.id=r.roll
        where st.id is null
           or st.data ->> 'course' is distinct from v_course
           or (coalesce(a.value ->> 'y','') <> ''
               and coalesce(st.data -> 'cls' ->> 'y','') <> a.value ->> 'y')
           or (coalesce(a.value ->> 'm','') <> ''
               and coalesce(st.data -> 'cls' ->> 'm','') <> a.value ->> 'm')
           or (coalesce(a.value ->> 'd','') <> ''
               and coalesce(st.data -> 'cls' ->> 'd','') <> a.value ->> 'd')
      )
  );
end;
$function$;

CREATE OR REPLACE FUNCTION private.tspdc_staff_can_training_enrollment(p_id text, p_data jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_course text := coalesce(p_data ->> 'courseId','');
  v_roll text := coalesce(p_data ->> 'roll','');
begin
  if private.tspdc_level() >= 2 then return true; end if;
  if not private.tspdc_staff_has_mod('trn')
     or coalesce(p_data ->> 'kind','') <> 'enrollment'
     or coalesce(p_data -> 'active','false'::jsonb) <> 'true'::jsonb
     or v_course = '' or v_roll !~ '^[0-9]{3}$'
     or p_id <> 'enrol_' || v_course || '_' || v_roll
     or coalesce(p_data ->> 'id','') <> p_id then
    return false;
  end if;

  return exists (
    select 1
    from public.tspdc_docs c
    join public.tspdc_docs s
      on s.collection='students' and s.id=v_roll
    join public.tspdc_docs a
      on a.collection='auth' and a.id=v_roll
    where c.collection='training'
      and c.id=v_course
      and c.data ->> 'kind'='course'
      and c.data ->> 'category'='Bridge Course'
      and coalesce(c.data ->> 'active','true')='true'
      and coalesce(s.data ->> 'pub','') <> ''
      and s.data ->> 'pub'=a.data ->> 'pub'
      and coalesce(p_data ->> 'studentName','')=coalesce(s.data ->> 'name','')
      and coalesce(p_data ->> 'studentCourse','')=coalesce(s.data ->> 'course','')
  );
end;
$function$;

CREATE OR REPLACE FUNCTION private.tspdc_staff_vault_allowed(p_id text, p_data jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_roll text := split_part(coalesce(p_id,''),'__',1);
  v_session text;
  v_course text;
begin
  if private.tspdc_level() <> 1
     or v_roll !~ '^[0-9]{3}$'
     or coalesce(p_data ->> 'roll','') <> v_roll
     or not exists (
       select 1 from public.tspdc_docs s
       join public.tspdc_docs a on a.collection='auth' and a.id=s.id
       where s.collection='students' and s.id=v_roll
         and coalesce(s.data ->> 'pub','') <> ''
         and s.data ->> 'pub'=a.data ->> 'pub'
     ) then
    return false;
  end if;

  if position('__s_' in p_id) > 0 then
    v_session := split_part(p_id,'__s_',2);
    return exists (
      select 1 from public.tspdc_docs x
      where x.collection='sessions' and x.id=v_session
        and private.tspdc_staff_can_attendance(x.data)
        and coalesce(x.data -> 'roster','[]'::jsonb) @> to_jsonb(v_roll)
    );
  end if;

  if position('__sp_' in p_id) > 0 then
    return private.tspdc_staff_has_mod('sp');
  end if;

  if position('__v_' in p_id) > 0 or position('__b_' in p_id) > 0 then
    return private.tspdc_can_manage_library();
  end if;

  if position('__training_e_' in p_id) > 0 then
    v_course := split_part(p_id,'__training_e_',2);
    return private.tspdc_staff_has_mod('trn')
      and exists (
        select 1 from public.tspdc_docs e
        join public.tspdc_docs c
          on c.collection='training' and c.id=e.data ->> 'courseId'
        where e.collection='training'
          and e.id='enrol_' || v_course || '_' || v_roll
          and e.data ->> 'kind'='enrollment'
          and coalesce(e.data ->> 'active','true')='true'
          and c.data ->> 'category'='Bridge Course'
      );
  end if;

  return false;
end;
$function$;

CREATE OR REPLACE FUNCTION private.tspdc_staff_can_read_student(p_data jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_staff jsonb;
  v_course text := coalesce(p_data ->> 'course','');
begin
  if private.tspdc_level()>=2 then return true; end if;
  if private.tspdc_level()<>1 or v_course='' then return false; end if;
  if private.tspdc_can_manage_library()
     or private.tspdc_staff_has_mod('trn')
     or private.tspdc_staff_has_mod('sp') then
    return true;
  end if;
  if not (
    private.tspdc_staff_has_mod('att')
    or private.tspdc_staff_has_mod('jr')
    or private.tspdc_staff_has_mod('jhod')
    or private.tspdc_staff_has_mod('jprincipal')
  ) then return false; end if;

  select d.data into v_staff
  from public.tspdc_docs d
  where d.collection='staff'
    and lower(d.id)=lower(coalesce(auth.jwt() ->> 'email',''))
  limit 1;

  return exists (
    select 1
    from jsonb_array_elements(coalesce(v_staff -> 'asg','[]'::jsonb)) a(value)
    where a.value ->> 'c'=v_course
      and (coalesce(a.value ->> 'y','')='' or coalesce(p_data -> 'cls' ->> 'y','')=a.value ->> 'y')
      and (coalesce(a.value ->> 'm','')='' or coalesce(p_data -> 'cls' ->> 'm','')=a.value ->> 'm')
      and (coalesce(a.value ->> 'd','')='' or coalesce(p_data -> 'cls' ->> 'd','')=a.value ->> 'd')
  );
end;
$function$;

CREATE OR REPLACE FUNCTION private.tspdc_staff_vault_delete_allowed(p_id text, p_data jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.tspdc_level()=1
     and position('__sp_' in coalesce(p_id,''))>0
     and private.tspdc_staff_vault_allowed(p_id,p_data);
$function$;

CREATE OR REPLACE FUNCTION private.tspdc_validate_portal_doc()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_item jsonb;
  v_clock text;
  v_period text;
  v_hour integer;
  v_minute integer;
  v_close integer;
  v_now integer;
  v_roll text;
  v_from integer;
  v_to integer;
  v_ranges jsonb;
  v_idx integer;
  v_batch text;
begin
  if tg_op='DELETE' then return old; end if;

  if new.id is null or btrim(new.id)='' or length(new.id)>180
     or new.collection is null or new.collection !~ '^[a-z][a-z0-9_]{1,59}$'
     or new.data is null or jsonb_typeof(new.data)<>'object'
     or octet_length(new.data::text)>1048576 then
    raise exception 'PORTAL_INVALID_DOCUMENT' using errcode='23514';
  end if;

  if new.collection='students' then
    if new.id !~ '^[0-9]{3}$'
       or coalesce(new.data ->> 'roll','') <> new.id
       or length(btrim(coalesce(new.data ->> 'name',''))) < 2
       or length(btrim(coalesce(new.data ->> 'name',''))) > 80
       or length(btrim(coalesce(new.data ->> 'course',''))) < 2
       or length(btrim(coalesce(new.data ->> 'course',''))) > 80
       or (coalesce(new.data ->> 'phone','') <> '' and new.data ->> 'phone' !~ '^[0-9]{10}$')
       or coalesce(new.data ->> 'pub','') !~ '^[A-Za-z0-9+/=]+$' then
      raise exception 'STUDENT_RECORD_VALIDATION_FAILED' using errcode='23514';
    end if;
  elsif new.collection='auth' then
    if new.id !~ '^[0-9]{3}$'
       or coalesce(new.data ->> 'salt','') !~ '^[A-Za-z0-9+/]{20,28}={0,2}$'
       or coalesce(new.data ->> 'iv','') !~ '^[A-Za-z0-9+/]{16}$'
       or coalesce(new.data ->> 'wrapped','') !~ '^[A-Za-z0-9+/=]+$'
       or coalesce(new.data ->> 'pub','') !~ '^[A-Za-z0-9+/=]+$' then
      raise exception 'STUDENT_AUTH_VALIDATION_FAILED' using errcode='23514';
    end if;
  elsif new.collection='vault' then
    v_roll := split_part(new.id,'__',1);
    if v_roll !~ '^[0-9]{3}$'
       or coalesce(new.data ->> 'roll','') <> v_roll
       or coalesce(new.data ->> 'k','') !~ '^[A-Za-z0-9+/=]+$'
       or coalesce(new.data ->> 'iv','') !~ '^[A-Za-z0-9+/]{16}$'
       or coalesce(new.data ->> 'c','') !~ '^[A-Za-z0-9+/=]+$' then
      raise exception 'STUDENT_VAULT_VALIDATION_FAILED' using errcode='23514';
    end if;
  elsif new.collection='seatcfg' then
    if coalesce(new.data ->> 'total','') !~ '^[0-9]{1,4}$'
       or (new.data ->> 'total')::integer > 5000
       or coalesce(new.data ->> 'closingTime','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(new.data ->> 'closingPeriod','PM') not in ('AM','PM') then
      raise exception 'LIBRARY_SETTINGS_VALIDATION_FAILED' using errcode='23514';
    end if;
  elsif new.collection='seatlog' then
    if new.id !~ '^[0-9]{3}$'
       or coalesce(new.data ->> 'roll','') <> new.id
       or coalesce(new.data ->> 'date','') !~ '^\d{4}-\d{2}-\d{2}$'
       or coalesce(new.data ->> 'inn','') !~ '^[0-9]{1,4}$'
       or (new.data ->> 'inn')::integer not between 0 and 1439
       or not exists (select 1 from public.tspdc_docs s join public.tspdc_docs a on a.collection='auth' and a.id=s.id
                     where s.collection='students' and s.id=new.id
                       and coalesce(s.data ->> 'pub','')<>'' and s.data ->> 'pub'=a.data ->> 'pub') then
      raise exception 'LIBRARY_SEAT_ENTRY_VALIDATION_FAILED' using errcode='23514';
    end if;
    if tg_op='INSERT' then
      select data ->> 'closingTime', coalesce(data ->> 'closingPeriod','PM')
        into v_clock,v_period
      from public.tspdc_docs where collection='seatcfg' and id='main';
      if v_clock is not null then
        if v_clock !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or v_period not in ('AM','PM') then
          raise exception 'LIBRARY_CLOSING_TIME_INVALID' using errcode='23514';
        end if;
        v_hour := split_part(v_clock,':',1)::integer;
        v_minute := split_part(v_clock,':',2)::integer;
        if v_hour > 12 and v_period='AM' then
          raise exception 'LIBRARY_CLOSING_TIME_INVALID' using errcode='23514';
        end if;
        v_close := (case when v_hour>12 then v_hour else (v_hour % 12) + case when v_period='PM' then 12 else 0 end end) * 60 + v_minute;
        v_now := extract(hour from timezone('Asia/Kolkata',clock_timestamp()))::integer*60
                 + extract(minute from timezone('Asia/Kolkata',clock_timestamp()))::integer;
        if v_now >= v_close then
          raise exception 'LIBRARY_CLOSED' using errcode='P0001';
        end if;
      end if;
    end if;
  elsif new.collection='library' then
    if not (coalesce(auth.jwt() ->> 'role','')='service_role' or private.tspdc_can_manage_library()) then
      raise exception 'LIBRARY_PERMISSION_DENIED' using errcode='42501';
    end if;
    if new.id !~ '^[0-9]{3}$'
       or not exists (select 1 from public.tspdc_docs s join public.tspdc_docs a on a.collection='auth' and a.id=s.id
                     where s.collection='students' and s.id=new.id
                       and coalesce(s.data ->> 'pub','')<>'' and s.data ->> 'pub'=a.data ->> 'pub') then
      raise exception 'LIBRARY_STUDENT_NOT_VERIFIED' using errcode='23514';
    end if;
    if new.data ? 'visits' and jsonb_typeof(new.data -> 'visits')<>'array' then
      raise exception 'LIBRARY_VISITS_INVALID' using errcode='23514';
    end if;
    if new.data ? 'books' and jsonb_typeof(new.data -> 'books')<>'array' then
      raise exception 'LIBRARY_BOOKS_INVALID' using errcode='23514';
    end if;
    if jsonb_array_length(coalesce(new.data -> 'visits','[]'::jsonb))>5000
       or jsonb_array_length(coalesce(new.data -> 'books','[]'::jsonb))>500 then
      raise exception 'LIBRARY_RECORD_LIMIT_EXCEEDED' using errcode='23514';
    end if;
    for v_item in select value from jsonb_array_elements(coalesce(new.data -> 'visits','[]'::jsonb)) loop
      if coalesce(v_item ->> 'id','')=''
         or coalesce(v_item ->> 'date','') !~ '^\d{4}-\d{2}-\d{2}$'
         or coalesce(v_item ->> 'inn','') !~ '^[0-9]{1,4}$'
         or coalesce(v_item ->> 'mins','') !~ '^[0-9]{1,4}$'
         or (v_item ->> 'inn')::integer not between 0 and 1439
         or (v_item ->> 'mins')::integer not between 0 and 1440 then
        raise exception 'LIBRARY_VISIT_VALIDATION_FAILED' using errcode='23514';
      end if;
    end loop;
    for v_item in select value from jsonb_array_elements(coalesce(new.data -> 'books','[]'::jsonb)) loop
      if coalesce(v_item ->> 'id','')=''
         or length(btrim(coalesce(v_item ->> 't',''))) < 1
         or length(coalesce(v_item ->> 't','')) > 180
         or coalesce(v_item ->> 'd','') !~ '^\d{4}-\d{2}-\d{2}$'
         or coalesce(v_item ->> 'due','') !~ '^\d{4}-\d{2}-\d{2}$'
         or coalesce(v_item ->> 'ret','false') not in ('true','false') then
        raise exception 'LIBRARY_BOOK_LOAN_VALIDATION_FAILED' using errcode='23514';
      end if;
    end loop;
  elsif new.collection='sessions' then
    if coalesce(new.data ->> 'course','')='' or length(new.data ->> 'course')>80
       or coalesce(new.data ->> 'subject','')='' or length(new.data ->> 'subject')>100
       or coalesce(new.data ->> 'date','') !~ '^\d{4}-\d{2}-\d{2}$'
       or new.data ->> 'date' > to_char(timezone('Asia/Kolkata',now()),'YYYY-MM-DD')
       or coalesce(new.data ->> 'type','') not in ('lec','prac')
       or jsonb_typeof(new.data -> 'roster')<>'array'
       or jsonb_typeof(new.data -> 'present')<>'array'
       or jsonb_array_length(new.data -> 'roster')=0
       or jsonb_array_length(new.data -> 'roster')>200
       or coalesce(new.data ->> 'total','') !~ '^[0-9]{1,3}$'
       or (new.data ->> 'total')::integer <> jsonb_array_length(new.data -> 'roster')
       or not ((new.data -> 'present') <@ (new.data -> 'roster'))
       or (select count(*) from jsonb_array_elements_text(new.data -> 'roster')) <>
          (select count(distinct value) from jsonb_array_elements_text(new.data -> 'roster'))
       or (select count(*) from jsonb_array_elements_text(new.data -> 'present')) <>
          (select count(distinct value) from jsonb_array_elements_text(new.data -> 'present')) then
      raise exception 'ATTENDANCE_VALIDATION_FAILED' using errcode='23514';
    end if;
    if new.data ->> 'type'='prac' then
      v_batch := coalesce(new.data ->> 'batch','');
      v_ranges := new.data -> 'batchRanges';
      if v_batch !~ '^(B([1-9]|10)|ALL)$'
         or jsonb_typeof(v_ranges)<>'array'
         or jsonb_array_length(v_ranges)<1 or jsonb_array_length(v_ranges)>10 then
        raise exception 'PRACTICAL_BATCH_VALIDATION_FAILED' using errcode='23514';
      end if;
      for v_idx in 0..jsonb_array_length(v_ranges)-1 loop
        v_item := v_ranges -> v_idx;
        if coalesce(v_item ->> 'from','') !~ '^[0-9]{1,3}$'
           or coalesce(v_item ->> 'to','') !~ '^[0-9]{1,3}$' then
          raise exception 'PRACTICAL_BATCH_RANGE_INVALID' using errcode='23514';
        end if;
        v_from := (v_item ->> 'from')::integer;
        v_to := (v_item ->> 'to')::integer;
        if v_from<0 or v_to>999 or v_from>v_to then
          raise exception 'PRACTICAL_BATCH_RANGE_INVALID' using errcode='23514';
        end if;
        if v_idx>0 then
          for v_hour in 0..v_idx-1 loop
            if not (
              v_to < ((v_ranges -> v_hour ->> 'from')::integer)
              or v_from > ((v_ranges -> v_hour ->> 'to')::integer)
            ) then
              raise exception 'PRACTICAL_BATCH_RANGES_OVERLAP' using errcode='23514';
            end if;
          end loop;
        end if;
      end loop;
      if v_batch <> 'ALL' then
        v_idx := substring(v_batch from 2)::integer - 1;
        if v_idx<0 or v_idx>=jsonb_array_length(v_ranges)
           or (new.data ->> 'batchFrom')::integer <> (v_ranges -> v_idx ->> 'from')::integer
           or (new.data ->> 'batchTo')::integer <> (v_ranges -> v_idx ->> 'to')::integer then
          raise exception 'PRACTICAL_BATCH_SELECTION_INVALID' using errcode='23514';
        end if;
      end if;
      if exists (
        select 1 from jsonb_array_elements_text(new.data -> 'roster') r(roll)
        where r.roll !~ '^[0-9]{3}$'
           or (v_batch<>'ALL' and (
             (r.roll::integer) < (new.data ->> 'batchFrom')::integer
             or (r.roll::integer) > (new.data ->> 'batchTo')::integer
           ))
      ) then
        raise exception 'PRACTICAL_ROSTER_OUTSIDE_BATCH' using errcode='23514';
      end if;
    end if;
    if not (coalesce(auth.jwt() ->> 'role','')='service_role'
            or private.tspdc_level()>=2
            or private.tspdc_staff_can_attendance(new.data)) then
      raise exception 'ATTENDANCE_SCOPE_PERMISSION_DENIED' using errcode='42501';
    end if;
  elsif new.collection='training' then
    if coalesce(new.data ->> 'kind','')='course' then
      if coalesce(auth.jwt() ->> 'role','')<>'service_role' and private.tspdc_level()<2 then
        raise exception 'TRAINING_COURSE_ADMIN_ONLY' using errcode='42501';
      end if;
      if length(btrim(coalesce(new.data ->> 'name','')))<3
         or length(coalesce(new.data ->> 'name',''))>100
         or coalesce(new.data ->> 'category','') not in ('Training','Bridge Course') then
        raise exception 'TRAINING_COURSE_VALIDATION_FAILED' using errcode='23514';
      end if;
    elsif coalesce(new.data ->> 'kind','')='enrollment' then
      if coalesce(new.data ->> 'roll','') !~ '^[0-9]{3}$'
         or coalesce(new.data ->> 'courseId','')=''
         or coalesce(new.data ->> 'id','')<>new.id
         or not exists (
           select 1 from public.tspdc_docs c
           join public.tspdc_docs s on s.collection='students' and s.id=new.data ->> 'roll'
           join public.tspdc_docs a on a.collection='auth' and a.id=s.id
           where c.collection='training' and c.id=new.data ->> 'courseId'
             and c.data ->> 'kind'='course'
             and coalesce(s.data ->> 'pub','')<> ''
             and s.data ->> 'pub'=a.data ->> 'pub'
         ) then
        raise exception 'TRAINING_ENROLLMENT_VALIDATION_FAILED' using errcode='23514';
      end if;
      if coalesce(auth.jwt() ->> 'role','')<>'service_role'
         and private.tspdc_level()<2
         and not private.tspdc_staff_can_training_enrollment(new.id,new.data) then
        raise exception 'TRAINING_ENROLLMENT_PERMISSION_DENIED' using errcode='42501';
      end if;
    elsif coalesce(new.data ->> 'kind','')='session' then
      if coalesce(auth.jwt() ->> 'role','')<>'service_role' and private.tspdc_level()<2 then
        raise exception 'TRAINING_SESSION_ADMIN_ONLY' using errcode='42501';
      end if;
      if jsonb_typeof(new.data -> 'roster')<>'array'
         or jsonb_typeof(new.data -> 'present')<>'array'
         or not ((new.data -> 'present') <@ (new.data -> 'roster'))
         or jsonb_array_length(new.data -> 'roster')>200 then
        raise exception 'TRAINING_SESSION_VALIDATION_FAILED' using errcode='23514';
      end if;
    else
      raise exception 'TRAINING_RECORD_KIND_INVALID' using errcode='23514';
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tspdc_need(col text, w boolean)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  v_level integer := private.tspdc_level();
begin
  if not coalesce(w,false) then
    if col in ('auth','vault','config','site','updates','seatcfg','seats','library_catalogue','library_stock') then return 0; end if;
    if v_level >= 2 then return 1; end if;
    if v_level <> 1 then return 2; end if;
    case col
      when 'students' then return 1;
      when 'audit' then return 1;
      when 'proposals' then return 1;
      when 'library' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
      when 'seatlog' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
      when 'seats' then return 1;
      when 'desk' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
      when 'library_catalogue' then return 0;
      when 'journals' then return case when private.tspdc_staff_has_mod('jr') or private.tspdc_staff_has_mod('jhod') or private.tspdc_staff_has_mod('jprincipal') then 1 else 2 end;
      when 'sports' then return case when private.tspdc_staff_has_mod('sp') then 1 else 2 end;
      when 'sessions' then return case when private.tspdc_staff_has_mod('att') then 1 else 2 end;
      when 'training' then return case when private.tspdc_staff_has_mod('trn') then 1 else 2 end;
      else return 2;
    end case;
  end if;

  if v_level >= 2 then return 2; end if;
  if v_level <> 1 then return 2; end if;
  case col
    when 'audit' then return 1;
    when 'proposals' then return 1;
    when 'library' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
    when 'seatlog' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
    when 'seats' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
    when 'desk' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
    when 'library_catalogue' then return case when private.tspdc_can_manage_library() then 1 else 2 end;
    when 'sports' then return case when private.tspdc_staff_has_mod('sp') then 1 else 2 end;
    when 'sessions' then return case when private.tspdc_staff_has_mod('att') then 1 else 2 end;
    when 'training' then return case when private.tspdc_staff_has_mod('trn') then 1 else 2 end;
    else return 2;
  end case;
end;
$function$;

CREATE OR REPLACE FUNCTION public.tspdc_level()
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select private.tspdc_level()
$function$;

CREATE OR REPLACE FUNCTION public.seat_enter(p_roll text, p_by text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  v_roll text := upper(btrim(coalesce(p_roll,'')));
  v_by text := left(coalesce(nullif(btrim(coalesce(p_by,'')),''),'Staff'),60);
  v_now timestamp;
  v_day text;
  v_min int;
  v_ts bigint;
  v_stu jsonb;
  v_old jsonb;
  v_total int;
  v_occ int;
  v_entry jsonb;
  v_cfg jsonb;
  v_clock text;
  v_period text;
  v_hour int;
  v_minute int;
  v_close int;
begin
  if coalesce(auth.jwt() ->> 'aal','') <> 'aal2'
     or not private.tspdc_can_manage_library() then
    raise exception 'LIBRARY_PERMISSION_DENIED' using errcode='42501';
  end if;
  if v_roll !~ '^[0-9]{3}$' then
    return jsonb_build_object('ok',false,'code','NO_STUDENT');
  end if;

  perform pg_advisory_xact_lock(hashtext('tspdc:seatlog'));

  v_now := timezone('Asia/Kolkata',clock_timestamp());
  v_day := to_char(v_now,'YYYY-MM-DD');
  v_min := extract(hour from v_now)::int*60 + extract(minute from v_now)::int;
  v_ts := (extract(epoch from clock_timestamp())*1000)::bigint;

  select data into v_cfg from public.tspdc_docs
  where collection='seatcfg' and id='main';
  v_clock := v_cfg ->> 'closingTime';
  v_period := coalesce(v_cfg ->> 'closingPeriod','PM');
  if v_clock is not null then
    if v_clock !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or v_period not in ('AM','PM') then
      raise exception 'LIBRARY_CLOSING_TIME_INVALID' using errcode='23514';
    end if;
    v_hour := split_part(v_clock,':',1)::int;
    v_minute := split_part(v_clock,':',2)::int;
    if v_hour>12 and v_period='AM' then
      raise exception 'LIBRARY_CLOSING_TIME_INVALID' using errcode='23514';
    end if;
    v_close := (case when v_hour>12 then v_hour else (v_hour%12)+case when v_period='PM' then 12 else 0 end end)*60+v_minute;
    if v_min >= v_close then
      return jsonb_build_object('ok',false,'code','CLOSED','closingTime',v_clock,'closingPeriod',v_period);
    end if;
  end if;

  select data into v_stu from public.tspdc_docs
  where collection='students' and id=v_roll;
  if v_stu is null
     or coalesce(v_stu ->> 'pub','')=''
     or not exists (select 1 from public.tspdc_docs where collection='auth' and id=v_roll) then
    return jsonb_build_object('ok',false,'code','NO_STUDENT');
  end if;

  select data into v_old from public.tspdc_docs
  where collection='seatlog' and id=v_roll;
  if v_old is not null then
    if v_old ->> 'date'=v_day then
      return jsonb_build_object('ok',false,'code','ALREADY_INSIDE',
        'name',coalesce(v_stu ->> 'name',''),'inn',v_old -> 'inn');
    end if;
    return jsonb_build_object('ok',false,'code','OLD_VISIT',
      'name',coalesce(v_stu ->> 'name',''),'date',v_old ->> 'date');
  end if;

  select coalesce((data ->> 'total')::int,0) into v_total
  from public.tspdc_docs where collection='seatcfg' and id='main';
  v_total := coalesce(v_total,0);
  if v_total<=0 or v_total>5000 then
    return jsonb_build_object('ok',false,'code','NOT_CONFIGURED');
  end if;

  select count(*) into v_occ from public.tspdc_docs
  where collection='seatlog' and (data ->> 'date')=v_day;
  if v_total>0 and v_occ>=v_total then
    return jsonb_build_object('ok',false,'code','FULL','occ',v_occ,'total',v_total);
  end if;

  v_entry := jsonb_build_object(
    'roll',v_roll,'name',coalesce(v_stu ->> 'name',''),
    'course',coalesce(v_stu ->> 'course',''),'date',v_day,
    'inn',v_min,'ts',v_ts,'by',v_by
  );
  insert into public.tspdc_docs(collection,id,data)
  values('seatlog',v_roll,v_entry);

  v_occ := v_occ+1;
  insert into public.tspdc_docs(collection,id,data)
  values('seats','live',jsonb_build_object('occ',v_occ,'day',v_day,'ts',v_ts))
  on conflict(collection,id) do update set data=excluded.data;

  return jsonb_build_object('ok',true,'code','OK','occ',v_occ,'total',v_total,'entry',v_entry);
exception
  when unique_violation then
    return jsonb_build_object('ok',false,'code','ALREADY_INSIDE');
end;
$function$;

CREATE OR REPLACE FUNCTION public.tspdc_restore_portal_snapshot(p_docs jsonb, p_admins jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  docs_count integer;
  admins_count integer;
begin
  if jsonb_typeof(p_docs) <> 'array'
     or jsonb_typeof(p_admins) <> 'array'
     or jsonb_array_length(p_docs) < 1
     or jsonb_array_length(p_docs) > 100000
     or jsonb_array_length(p_admins) < 1
     or jsonb_array_length(p_admins) > 1000 then
    raise exception 'BACKUP_PAYLOAD_SIZE_OR_FORMAT_INVALID' using errcode='23514';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_docs) d(value)
    where coalesce(d.value ->> 'collection','') !~ '^[a-z][a-z0-9_]{1,59}$'
       or coalesce(d.value ->> 'id','')=''
       or length(d.value ->> 'id')>180
       or jsonb_typeof(d.value -> 'data')<>'object'
       or octet_length((d.value -> 'data')::text)>1048576
  ) then
    raise exception 'BACKUP_DOCUMENT_VALIDATION_FAILED' using errcode='23514';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_docs) as x(collection text,id text,data jsonb,updated_at timestamptz)
    group by collection,id having count(*)>1
  ) then
    raise exception 'BACKUP_DUPLICATE_DOCUMENT_IDS' using errcode='23514';
  end if;

  if exists (
    select 1 from jsonb_array_elements_text(p_admins) a(email)
    where a.email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
       or length(a.email)>120
  ) or (
    select count(*) from jsonb_array_elements_text(p_admins)
  ) <> (
    select count(distinct lower(value)) from jsonb_array_elements_text(p_admins)
  ) then
    raise exception 'BACKUP_ADMIN_LIST_VALIDATION_FAILED' using errcode='23514';
  end if;

  delete from public.tspdc_docs;
  insert into public.tspdc_docs(collection,id,data,updated_at)
  select x.collection,x.id,x.data,coalesce(x.updated_at,now())
  from jsonb_to_recordset(p_docs) as x(collection text,id text,data jsonb,updated_at timestamptz);
  get diagnostics docs_count = row_count;

  delete from public.tspdc_admins;
  insert into public.tspdc_admins(email)
  select value from jsonb_array_elements_text(p_admins);
  get diagnostics admins_count = row_count;

  return jsonb_build_object('ok',true,'documents_restored',docs_count,'admins_restored',admins_count);
end;
$function$;


drop trigger if exists tspdc_seat_cap on public.tspdc_docs;
drop trigger if exists tspdc_docs_validate on public.tspdc_docs;
create trigger tspdc_docs_validate
before insert or update on public.tspdc_docs
for each row execute function private.tspdc_validate_portal_doc();

drop policy if exists tspdc_vault_staff_insert on public.tspdc_docs;
drop policy if exists tspdc_vault_staff_update on public.tspdc_docs;
drop policy if exists tspdc_vault_staff_delete on public.tspdc_docs;

drop policy if exists tspdc_delete on public.tspdc_docs;
create policy tspdc_delete on public.tspdc_docs for delete to anon, authenticated using ((( SELECT private.tspdc_level() AS tspdc_level) >= tspdc_need(collection, true)) AND ((collection <> ALL (ARRAY['audit'::text, 'sessions'::text, 'training'::text])) OR (( SELECT private.tspdc_level() AS tspdc_level) >= 2)));

drop policy if exists tspdc_insert on public.tspdc_docs;
create policy tspdc_insert on public.tspdc_docs for insert to anon, authenticated with check (( SELECT private.tspdc_level() AS tspdc_level) >= tspdc_need(collection, true));

drop policy if exists tspdc_select on public.tspdc_docs;
create policy tspdc_select on public.tspdc_docs for select to anon, authenticated using ((( SELECT private.tspdc_level() AS tspdc_level) >= tspdc_need(collection, false)) AND ((collection <> 'students'::text) OR private.tspdc_staff_can_read_student(data)));

drop policy if exists tspdc_update on public.tspdc_docs;
create policy tspdc_update on public.tspdc_docs for update to anon, authenticated using ((( SELECT private.tspdc_level() AS tspdc_level) >= tspdc_need(collection, true)) AND ((collection <> ALL (ARRAY['audit'::text, 'seatlog'::text])) OR (( SELECT private.tspdc_level() AS tspdc_level) >= 2))) with check ((( SELECT private.tspdc_level() AS tspdc_level) >= tspdc_need(collection, true)) AND ((collection <> ALL (ARRAY['audit'::text, 'seatlog'::text])) OR (( SELECT private.tspdc_level() AS tspdc_level) >= 2)));

drop policy if exists tspdc_vault_module_delete on public.tspdc_docs;
create policy tspdc_vault_module_delete on public.tspdc_docs for delete to authenticated using ((collection = 'vault'::text) AND private.tspdc_staff_vault_delete_allowed(id, data));

drop policy if exists tspdc_vault_module_insert on public.tspdc_docs;
create policy tspdc_vault_module_insert on public.tspdc_docs for insert to authenticated with check ((collection = 'vault'::text) AND private.tspdc_staff_vault_allowed(id, data));

drop policy if exists tspdc_vault_module_update on public.tspdc_docs;
create policy tspdc_vault_module_update on public.tspdc_docs for update to authenticated using ((collection = 'vault'::text) AND private.tspdc_staff_vault_allowed(id, data)) with check ((collection = 'vault'::text) AND private.tspdc_staff_vault_allowed(id, data));


grant usage on schema private to anon, authenticated;
grant execute on function private.tspdc_level() to anon, authenticated;
grant execute on function private.tspdc_can_manage_library() to authenticated;
grant execute on function private.tspdc_staff_has_mod(text) to authenticated;
grant execute on function private.tspdc_staff_can_attendance(jsonb) to authenticated;
grant execute on function private.tspdc_staff_can_training_enrollment(text,jsonb) to authenticated;
grant execute on function private.tspdc_staff_vault_allowed(text,jsonb) to authenticated;
grant execute on function private.tspdc_staff_can_read_student(jsonb) to anon, authenticated;
grant execute on function private.tspdc_staff_vault_delete_allowed(text,jsonb) to authenticated;
revoke all on function private.tspdc_validate_portal_doc() from public, anon, authenticated;

revoke all on function public.tspdc_level() from public, anon;
grant execute on function public.tspdc_level() to authenticated;
grant execute on function public.tspdc_need(text,boolean) to anon, authenticated;
revoke all on function public.seat_enter(text,text) from public, anon;
grant execute on function public.seat_enter(text,text) to authenticated;
revoke all on function public.tspdc_restore_portal_snapshot(jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.tspdc_restore_portal_snapshot(jsonb,jsonb) to service_role;
revoke all on function public.tspdc_allow_portal_error(text) from public, anon, authenticated;
grant execute on function public.tspdc_allow_portal_error(text) to service_role;
revoke all on function public.tspdc_get_or_create_push_config(jsonb,text) from public, anon, authenticated;
grant execute on function public.tspdc_get_or_create_push_config(jsonb,text) to service_role;
revoke all on function public.verify_library_cron_token(text) from public, anon, authenticated;
grant execute on function public.verify_library_cron_token(text) to service_role;
revoke all on function public.tspdc_seat_guard() from public, anon, authenticated;
revoke all on function public.tspdc_seat_cap() from public, anon, authenticated;
revoke all on function public.tspdc_finish_seat_visit(text,jsonb) from public, anon, authenticated;
grant execute on function public.tspdc_finish_seat_visit(text,jsonb) to authenticated, service_role;
commit;
