-- Validações no banco: o app valida, mas o banco é a última barreira (a API é pública).
alter table profiles
  add constraint profiles_name_len check (char_length(full_name) between 1 and 100),
  add constraint profiles_phone_len check (phone is null or char_length(phone) <= 30);
alter table vans
  add constraint vans_name_len check (char_length(name) between 1 and 80),
  add constraint vans_plate_len check (plate is null or char_length(plate) <= 12);
alter table schools
  add constraint schools_name_len check (char_length(name) between 1 and 120),
  add constraint schools_coords check (lat between -90 and 90 and lng between -180 and 180);
alter table students
  add constraint students_name_len check (char_length(name) between 1 and 100),
  add constraint students_addr_len check (char_length(home_address) between 1 and 300),
  add constraint students_coords check (home_lat between -90 and 90 and home_lng between -180 and 180),
  add constraint students_times check (school_start is null or school_end is null or school_start < school_end);
alter table van_locations
  add constraint van_locations_coords check (lat between -90 and 90 and lng between -180 and 180);
alter table schedule_overrides
  add constraint overrides_date_range check (date between current_date - 7 and current_date + 400);
