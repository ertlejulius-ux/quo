-- Settings for the fog-of-war map (the app computes the uncovered cells itself).
-- Admins can change both values in the app: Admin > Configuration.
insert into public.app_config (key, value, description) values
  ('map.cell_size_m', '250',
   'Fog map: edge length of one cell in meters. Smaller = more detail, slower to uncover.'),
  ('map.reveal_radius_cells', '1',
   'Fog map: how many cells around a finished quest are uncovered (0 = only its own cell, 1 = 3x3).')
on conflict (key) do nothing;
