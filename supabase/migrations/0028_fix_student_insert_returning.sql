-- Regressão da 0012: ao cadastrar o filho, o INSERT ... RETURNING exige que a linha seja legível, mas o vínculo em
-- student_guardians só nasce num gatilho AFTER INSERT. O dono (guardian_id) passa a ler a própria linha diretamente.
drop policy "guardians read students" on students;
create policy "guardians read students" on students for select to authenticated
  using (guardian_id = (select auth.uid()) or private.is_guardian_of_student(id));
