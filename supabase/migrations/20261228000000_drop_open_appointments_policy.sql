-- Quita la política que permitía cualquier operación sobre los turnos. Se puede correr más de una vez.
DROP POLICY IF EXISTS "Allow all operations on appointments" ON public.appointments;
