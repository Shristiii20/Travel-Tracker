-- =====================================================================
-- verify_schema.sql : proves the constraints actually work.
-- Run in pgAdmin Query Tool AFTER migration + seed.
-- Look at the "Messages" tab: every line should start with PASS.
-- All test rows are deleted at the end (the script leaves no data behind).
-- =====================================================================

DO $$
DECLARE
  v_user_id  INTEGER;
  v_user2_id INTEGER;
  n          INTEGER;
BEGIN
  INSERT INTO users (username, email, password_hash)
  VALUES ('verify_user', 'verify@example.com', 'not-a-real-hash')
  RETURNING id INTO v_user_id;

  INSERT INTO user_settings (user_id) VALUES (v_user_id);
  INSERT INTO user_destinations (user_id, country_code, status) VALUES (v_user_id, 'JP', 'visited');
  RAISE NOTICE 'PASS: user, settings and destination inserted';

  -- 1. Same country twice for one user
  BEGIN
    INSERT INTO user_destinations (user_id, country_code, status) VALUES (v_user_id, 'JP', 'bucket_list');
    RAISE NOTICE 'FAIL: duplicate (user, country) was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS: duplicate (user, country) rejected';
  END;

  -- 2. Invalid status
  BEGIN
    INSERT INTO user_destinations (user_id, country_code, status) VALUES (v_user_id, 'FR', 'maybe');
    RAISE NOTICE 'FAIL: invalid status was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: invalid status rejected';
  END;

  -- 3. Unknown country code
  BEGIN
    INSERT INTO user_destinations (user_id, country_code, status) VALUES (v_user_id, 'ZZ', 'visited');
    RAISE NOTICE 'FAIL: unknown country was accepted';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS: unknown country rejected';
  END;

  -- 4. Bad hex color
  BEGIN
    UPDATE user_settings SET map_color = 'indigo' WHERE user_id = v_user_id;
    RAISE NOTICE 'FAIL: non-hex color was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: non-hex color rejected';
  END;

  -- 5. Case-insensitive duplicate email / username
  BEGIN
    INSERT INTO users (username, email, password_hash) VALUES ('other_name', 'VERIFY@example.com', 'x');
    RAISE NOTICE 'FAIL: email differing only by case was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS: duplicate email (case-insensitive) rejected';
  END;
  BEGIN
    INSERT INTO users (username, email, password_hash) VALUES ('VERIFY_USER', 'other@example.com', 'x');
    RAISE NOTICE 'FAIL: username differing only by case was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'PASS: duplicate username (case-insensitive) rejected';
  END;

  -- 6. Bad username format
  BEGIN
    INSERT INTO users (username, email, password_hash) VALUES ('a b', 'space@example.com', 'x');
    RAISE NOTICE 'FAIL: username with a space was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: invalid username rejected';
  END;

  -- 7. Deleting a country that is in use is blocked (ON DELETE RESTRICT)
  BEGIN
    DELETE FROM countries WHERE code = 'JP';
    RAISE NOTICE 'FAIL: country in use was deleted';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS: deleting a country in use is restricted';
  END;

  -- 8. Deleting a user cascades to settings and destinations
  DELETE FROM users WHERE id = v_user_id;
  SELECT count(*) INTO n FROM user_settings WHERE user_id = v_user_id;
  SELECT n + count(*) INTO n FROM user_destinations WHERE user_id = v_user_id;
  IF n = 0 THEN
    RAISE NOTICE 'PASS: deleting a user cascades to settings and destinations';
  ELSE
    RAISE NOTICE 'FAIL: % child rows survived user deletion', n;
  END IF;

  -- 9. updated_at trigger moves the timestamp forward
  INSERT INTO users (username, email, password_hash)
  VALUES ('verify_user2', 'verify2@example.com', 'x') RETURNING id INTO v_user2_id;
  UPDATE users SET created_at = now() - interval '1 day', updated_at = now() - interval '1 day'
   WHERE id = v_user2_id;
  UPDATE users SET bio = 'hello' WHERE id = v_user2_id;
  IF (SELECT updated_at > now() - interval '1 hour' FROM users WHERE id = v_user2_id) THEN
    RAISE NOTICE 'PASS: updated_at trigger works';
  ELSE
    RAISE NOTICE 'FAIL: updated_at did not change';
  END IF;

  -- 10. Home country: deleting the country sets it to NULL.
  -- (Done on a throwaway country so real data is untouched.)
  INSERT INTO countries (code, name, continent) VALUES ('QQ', 'Verifyland', 'Europe');
  UPDATE users SET home_country_code = 'QQ' WHERE id = v_user2_id;
  DELETE FROM countries WHERE code = 'QQ';
  IF (SELECT home_country_code IS NULL FROM users WHERE id = v_user2_id) THEN
    RAISE NOTICE 'PASS: deleting a home country sets users.home_country_code to NULL';
  ELSE
    RAISE NOTICE 'FAIL: home_country_code was not cleared';
  END IF;

  -- Clean up
  DELETE FROM users WHERE id = v_user2_id;
  RAISE NOTICE 'DONE: test data removed';
END $$;

-- Overview queries -------------------------------------------------------
SELECT continent, COUNT(*) AS countries FROM countries GROUP BY continent ORDER BY continent;
SELECT COUNT(*) AS total_countries FROM countries;
SELECT COUNT(*) AS total_aliases FROM country_aliases;
SELECT table_name FROM information_schema.tables
 WHERE table_schema = 'public' ORDER BY table_name;