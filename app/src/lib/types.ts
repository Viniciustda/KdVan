export type Direction = 'to_school' | 'to_home';
export type StopStatus = 'pending' | 'picked_up' | 'dropped_off' | 'skipped';
export type TripStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export type Van = {
  id: string; driver_id: string; name: string; plate: string | null; invite_code: string; public_id: string;
};
export type Student = {
  id: string; guardian_id: string; van_id: string | null; name: string;
  home_address: string; home_lat: number; home_lng: number;
  school_id: string | null; school_start: string | null; school_end: string | null;
};
export type School = { id: string; name: string; address: string | null; lat: number; lng: number };
export type Schedule = { id: string; student_id: string; weekday: number; to_school: boolean; to_home: boolean };
export type Trip = { id: string; van_id: string; date: string; direction: Direction; status: TripStatus };
export type TripStop = {
  id: string; trip_id: string; student_id: string; position: number;
  status: StopStatus; eta: string | null; completed_at: string | null;
  drop_position: number | null; dropoff_eta: string | null;
  picked_at: string | null; dropped_at: string | null;
  alt_label: string | null; alt_lat: number | null; alt_lng: number | null;
};
export type VanLocation = { van_id: string; lat: number; lng: number; heading: number | null; updated_at: string };
export type LatLng = { lat: number; lng: number };

export const directionLabel: Record<Direction, string> = {
  to_school: 'Ida (casa → escola)',
  to_home: 'Volta (escola → casa)',
};
