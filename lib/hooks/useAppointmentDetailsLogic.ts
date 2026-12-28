import { useState } from "react";
import { useFetchOnce } from "@/lib/hooks/useFetchOnce";
import { getServices } from "@/lib/repository/services";
import { deleteAppointment, updateAppointment } from "@/lib/repository/appointments";
import { upsertClient } from "@/lib/repository/clients";
import { Appointment, AppointmentUpdates } from "@/lib/types/Appointment";
import { Barber } from "@/lib/types/Barbers";
import { Service } from "@/lib/types/Services";
import { toast } from "@/lib/store/useToastStore";
import { normalizePhone } from "@/utils/phone";
import { formatLocalDate } from "@/lib/dates/argentina";

export function useAppointmentDetailsLogic(appointment: Appointment, barbers: Barber[]) {
  const { data, loading: loadingFetch } = useFetchOnce<Service[]>("services", getServices);
  const services: Service[] = data ?? [];
  const [showService, setShowService] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingUpdate, setLoadingUpdate] = useState(false);

  // Datos del turno
  const [selectedBarberId, setSelectedBarberId] = useState(appointment.barber_id);
  const [date, setDate] = useState<Date | null>(new Date(`${appointment.date}T${appointment.start_time}`));
  const [startTime, setStartTime] = useState(appointment.start_time.slice(0, 5));
  const [endTime, setEndTime] = useState(appointment.end_time.slice(0, 5));
  const [client, setClient] = useState(appointment.client);
  const [phone, setPhone] = useState(appointment.phone ?? "");
  const [selectedServiceId, setSelectedServiceId] = useState(appointment.service_id);
  const [price, setPrice] = useState(appointment.price);

  const isBlockedRange = appointment.phone === "0000000000";
  const hasChanges =
    selectedBarberId !== appointment.barber_id ||
    (date ? formatLocalDate(date) : undefined) !== appointment.date ||
    startTime !== appointment.start_time ||
    endTime !== appointment.end_time ||
    client !== appointment.client ||
    phone !== (appointment.phone ?? "") ||
    price !== appointment.price ||
    selectedServiceId !== appointment.service_id;

  const handleDelete = async () => {
    setLoading(true);
    const barberName = barbers?.find((b) => b.id === selectedBarberId)?.name || "admin";
    const res = await deleteAppointment(appointment.id, barberName);
    if (res.success) {
      toast.success("Turno eliminado con éxito");
    } else {
      toast.error(res.error || "Error al eliminar el turno");
    }
    setLoading(false);
    return res.success;
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) return false;
    setLoadingUpdate(true);
    
    const updates: AppointmentUpdates = {};
    if (selectedBarberId !== appointment.barber_id) updates.barber_id = selectedBarberId;
    if (date) {
      const isoDate = formatLocalDate(date);
      if (isoDate !== appointment.date) updates.date = isoDate;
    }
    if (startTime !== appointment.start_time) updates.start_time = startTime;
    if (endTime !== appointment.end_time) updates.end_time = endTime;
    if (client !== appointment.client) updates.client = client;

    let finalPhone = phone;
    if (phone && !isBlockedRange) {
      const normPhone = normalizePhone(phone);
      if (normPhone.isValid) {
        finalPhone = normPhone.e164;
      }
    }

    if (phone !== appointment.phone) updates.phone = finalPhone;
    if (selectedServiceId !== appointment.service_id) updates.service_id = selectedServiceId;
    if (price !== appointment.price) updates.price = price;

    if (!isBlockedRange && ("start_time" in updates || "service_id" in updates)) {
      const service = services.find((s) => s.id === selectedServiceId);
      if (service) {
        const duration = service.duration;
        const endDate = new Date(`${formatLocalDate(date!)}T${startTime}`);
        endDate.setMinutes(endDate.getMinutes() + duration);
        updates.end_time = endDate.toTimeString().slice(0, 5);
      }
    }

    if (!isBlockedRange && client && finalPhone) {
      const clientRecord = await upsertClient(client, finalPhone);
      if (clientRecord) updates.client_id = clientRecord.id;
    }

    if (appointment.arca_invoice_id) {
      toast.error("No se puede editar un turno que ya posee comprobante fiscal emitido");
      setLoadingUpdate(false);
      return false;
    }

    const res = await updateAppointment(appointment.id, updates);
    if (res.success) {
      toast.success("Turno editado con éxito");
    } else {
      toast.error(res.error || "Error al editar el turno");
    }
    setLoadingUpdate(false);
    return res.success;
  };

  return {
    loadingFetch,
    services,
    showService,
    setShowService,
    loading,
    loadingUpdate,
    selectedBarberId,
    setSelectedBarberId,
    date,
    setDate,
    startTime,
    setStartTime,
    endTime,
    setEndTime,
    client,
    setClient,
    phone,
    setPhone,
    selectedServiceId,
    setSelectedServiceId,
    price,
    setPrice,
    isBlockedRange,
    hasChanges,
    handleDelete,
    handleUpdate,
  };
}
