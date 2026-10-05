-- Um motorista, uma van (o app assume isso em várias telas)
create unique index vans_one_per_driver on vans (driver_id);
