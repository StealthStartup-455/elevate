-- A stored demo login name for every climber (#128). It used to be worked out
-- from the name on every login, so two climbers with the same name shared one
-- login and a name edit changed it. Stored once, unique per gym, never changed
-- by a name edit.
ALTER TABLE "Climber" ADD COLUMN "username" TEXT;

-- Backfill what the app already worked out, so existing logins keep working:
-- a demo account keeps its demo- name; everyone else gets first.last in plain
-- lowercase ASCII (accents and punctuation removed), with a number added on a
-- clash. Demo accounts go first, then the oldest climbers, so the earliest
-- keeps the plain name.
DO $$
DECLARE
  r RECORD;
  base TEXT;
  candidate TEXT;
  n INTEGER;
BEGIN
  FOR r IN
    SELECT "id", "gymId", "firstName", "lastName", "externalId"
    FROM "Climber"
    ORDER BY ("externalId" LIKE 'demo-%') DESC, "createdAt", "id"
  LOOP
    IF r."externalId" LIKE 'demo-%' THEN
      base := r."externalId";
    ELSE
      base := coalesce(
        nullif(concat_ws(
          '.',
          nullif(regexp_replace(translate(replace(replace(replace(lower(r."firstName"), 'ß', 'ss'), 'æ', 'ae'), 'œ', 'oe'), 'àáâãäåāăąçćčďđèéêëēěęğìíîïīıłñńňòóôõöøōőřśšşťùúûüūůűųýÿžźż', 'aaaaaaaaacccddeeeeeeegiiiiiilnnnoooooooorssstuuuuuuuuyyzzz'), '[^a-z0-9]', '', 'g'), ''),
          nullif(regexp_replace(translate(replace(replace(replace(lower(r."lastName"), 'ß', 'ss'), 'æ', 'ae'), 'œ', 'oe'), 'àáâãäåāăąçćčďđèéêëēěęğìíîïīıłñńňòóôõöøōőřśšşťùúûüūůűųýÿžźż', 'aaaaaaaaacccddeeeeeeegiiiiiilnnnoooooooorssstuuuuuuuuyyzzz'), '[^a-z0-9]', '', 'g'), '')
        ), ''),
        'climber'
      );
    END IF;
    candidate := base;
    n := 1;
    WHILE EXISTS (SELECT 1 FROM "Climber" WHERE "gymId" = r."gymId" AND "username" = candidate) LOOP
      n := n + 1;
      candidate := base || n::text;
    END LOOP;
    UPDATE "Climber" SET "username" = candidate WHERE "id" = r."id";
  END LOOP;
END
$$;

CREATE UNIQUE INDEX "Climber_gymId_username_key" ON "Climber"("gymId", "username");
