-- Foto de portada del inicio propia de cada local (sin valor se usa la genérica).
ALTER TABLE public.business_settings
ADD COLUMN IF NOT EXISTS hero_photo TEXT NULL;

-- Marca de las liquidaciones de saldo inicial: no se pueden anular.
ALTER TABLE public.commission_payouts
ADD COLUMN IF NOT EXISTS is_opening_balance BOOLEAN NOT NULL DEFAULT false;

-- Marca las filas base creadas por la migración de historial (sin esas filas no hace nada).
UPDATE public.commission_payouts
SET is_opening_balance = true
WHERE paid_by = 'migracion'
  AND total_paid = 0
  AND receipt_notes = 'Historial anterior a la migración: ya pagado por fuera del sistema'
  AND is_opening_balance = false;
