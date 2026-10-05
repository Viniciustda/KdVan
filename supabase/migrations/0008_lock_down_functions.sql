-- send_notification é interna (chamada só pelos gatilhos); ninguém pode chamá-la pela API.
revoke execute on function send_notification(uuid, text, text, jsonb) from public, anon, authenticated;

-- Funções de gatilho/internas nunca devem ser expostas como RPC
revoke execute on function handle_new_user() from public, anon, authenticated;
revoke execute on function sync_stops_on_override() from public, anon, authenticated;
revoke execute on function notify_guardian_on_stop() from public, anon, authenticated;
revoke execute on function notify_driver_on_override() from public, anon, authenticated;
revoke execute on function notify_van_near() from public, anon, authenticated;

-- RPCs de uso do app: só usuários autenticados (não anônimos)
revoke execute on function start_trip(uuid, date, trip_direction) from public, anon;
revoke execute on function finish_trip(uuid) from public, anon;
revoke execute on function roster_for(uuid, date) from public, anon;
revoke execute on function student_attends(uuid, date, trip_direction) from public, anon;
revoke execute on function link_student_to_van(uuid, text) from public, anon;
revoke execute on function unlink_student_from_van(uuid) from public, anon;
revoke execute on function remove_student_from_my_van(uuid) from public, anon;
