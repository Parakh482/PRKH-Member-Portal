-- TSPDC Training & Bridge Courses
-- The module stores course, enrollment and session metadata in the existing
-- tspdc_docs collection wrapper. Only MFA-verified administrators (level 2)
-- may read or write this collection. Students receive only their own
-- encrypted copies in vault/<roll>__training_*.

CREATE OR REPLACE FUNCTION public.tspdc_need(col text, w boolean)
RETURNS integer
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
  SELECT COALESCE((
    SELECT CASE WHEN w THEN t.wl ELSE t.rl END
    FROM (VALUES
      ('auth',0,2),('vault',0,1),('config',0,2),('site',0,2),('updates',0,2),
      ('students',1,2),('library',1,1),('journals',1,1),('sports',1,1),('sessions',1,1),
      ('results',2,2),('fees',2,2),('exams',2,2),('staff',1,2),('desk',1,2),
      ('proposals',1,1),('audit',1,1),
      ('seatcfg',0,2),('seats',0,1),('seatlog',1,1),
      ('training',2,2)
    ) AS t(c,rl,wl)
    WHERE t.c = col
  ), 2)
$function$;

-- Expected check:
-- SELECT public.tspdc_need('training', false) AS read_level,
--        public.tspdc_need('training', true) AS write_level;
-- Both values must be 2 (administrator only).
