ALTER TABLE referees
    ADD COLUMN country TEXT;


UPDATE referees
SET
    country = NULLIF(btrim(substring(name from '.*, (.*)$')), ''),
    name    = btrim(regexp_replace(name, ', [^,]+$', ''))
WHERE name LIKE '%, %';
