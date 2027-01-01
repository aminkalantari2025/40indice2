CREATE TABLE IF NOT EXISTS neighborhood_observations (
  id text PRIMARY KEY,
  district_id integer NOT NULL,
  district_name text NOT NULL,
  city_name text NOT NULL,
  category text,
  note text NOT NULL,
  created_at text NOT NULL
);
CREATE INDEX IF NOT EXISTS nh_obs_district ON neighborhood_observations (district_id);