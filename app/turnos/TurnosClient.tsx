"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { CalendarSkeleton } from "@/components/loading/Skeleton";
import { Barber } from "@/lib/types/Barbers";
import { Service } from "@/lib/types/Services";
import { Appointment } from "@/lib/types/Appointment";
import { useAuth } from "@/lib/auth/AuthContext";
import { CalendarEvent } from "@/lib/types/CalendarEvent";
import { useSelectedBarber } from "@/lib/hooks/useSelectedBarber";
import { useIsCompact, useIsMobile } from "@/lib/hooks/useMediaQuery";
import { useTurnosStore } from "@/lib/store/useTurnosStore";
import { useShallow } from "zustand/react/shallow";
import { useFetchOnce } from "@/lib/hooks/useFetchOnce";
import { getServices } from "@/lib/repository/services";
import ServiceSelectionCards from "@/components/turnos/ServiceSelectionCards";
import BarberSelectionCards from "@/components/turnos/BarberSelectionCards";
import TurnoInlineView from "@/components/turnos/TurnoInlineView";
import { Check } from "lucide-react";

const BookingSplitPanel = dynamic(
  () => import("@/components/turnos/BookingSplitPanel"),
  { ssr: false, loading: () => null }
);

const CustomCalendar = dynamic(() => import("@/components/calendar/CustomCalendar"), {
  ssr: false,
  loading: () => <CalendarSkeleton />,
});

const AppointmentDetailsSplitPanel = dynamic(
  () => import("@/components/turnos/AppointmentDetailsSplitPanel"),
  { ssr: false, loading: () => null }
);

interface Props {
  initialBarbers: Barber[];
  initialServices?: Service[];
}

export default function TurnosClient({ initialBarbers, initialServices }: Readonly<Props>) {
  const { barberId, role } = useAuth();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const isCompact = useIsCompact();
  // Altura de la página antes de abrir el panel, para volver ahí al cerrarlo
  const savedScrollY = useRef<number | null>(null);

  // Servicios disponibles
  const { data: fetchedServices = [] } = useFetchOnce<Service[]>("services", getServices);
  const services: Service[] = useMemo(() => {
    if (initialServices && initialServices.length > 0) return initialServices;
    return fetchedServices || [];
  }, [initialServices, fetchedServices]);

  // Manejo de barbero seleccionado
  const { selectedBarberId, selectedBarber, setBarberId } = useSelectedBarber(
    initialBarbers,
    role,
    barberId
  );

  // Servicio seleccionado
  const [selectedService, setSelectedService] = useState<Service | null>(null);

  // Inicializar servicio desde query param (?service=id_o_slug)
  useEffect(() => {
    const serviceParam = searchParams.get("service");
    if (serviceParam && services.length > 0 && !selectedService) {
      const match = services.find(
        (s) => s.id === Number(serviceParam) || s.name.toLowerCase() === serviceParam.toLowerCase()
      );
      if (match) {
        setSelectedService(match);
        if (role === "guest" && (selectedBarberId === null || selectedBarberId < 0)) {
          setCurrentStep(2);
        }
      }
    }
  }, [searchParams, services, selectedService, role, selectedBarberId]);

  // Paso actual (1: Servicio, 2: Barbero, 3: Calendario & Split-View)
  // Para barberos/admin logueados, inicializar directamente en el calendario (paso 3)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(() => {
    if (role !== "guest") return 3;
    return 1;
  });

  // Asegurar que usuarios logueados (admin/barbero) vean directamente la agenda en el Paso 3
  useEffect(() => {
    if (role !== "guest") {
      setCurrentStep(3);
    }
  }, [role]);

  const {
    isReservarOpen,
    isDetailOpen,
    selectedAppointment,
    selectedDate,
    events,
    calendarRefreshSignal,
    closeReservar,
    openDetail,
    closeDetail,
    triggerCalendarRefresh,
    openReservar,
  } = useTurnosStore(
    useShallow((state) => ({
      isReservarOpen: state.isReservarOpen,
      isDetailOpen: state.isDetailOpen,
      selectedAppointment: state.selectedAppointment,
      selectedDate: state.selectedDate,
      events: state.events,
      calendarRefreshSignal: state.calendarRefreshSignal,
      closeReservar: state.closeReservar,
      openDetail: state.openDetail,
      closeDetail: state.closeDetail,
      triggerCalendarRefresh: state.triggerCalendarRefresh,
      openReservar: state.openReservar,
    }))
  );

  const panelOpen = Boolean(isReservarOpen || (isDetailOpen && selectedAppointment));
  const showSidePanel = panelOpen && !isCompact;
  const calendarHidden = panelOpen && isCompact;

  // El store conserva el panel abierto al salir de /turnos; el calendario no puede montarse oculto
  useEffect(() => {
    closeReservar();
    closeDetail();
  }, [closeReservar, closeDetail]);

  // El calendario no cambia de vista mientras está oculto
  const [calendarIsMobile, setCalendarIsMobile] = useState(isMobile);
  useEffect(() => {
    if (!calendarHidden) setCalendarIsMobile(isMobile);
  }, [isMobile, calendarHidden]);

  useLayoutEffect(() => {
    if (panelOpen) return;
    if (savedScrollY.current !== null && isCompact) {
      window.scrollTo(0, savedScrollY.current);
    }
    savedScrollY.current = null;
  }, [panelOpen, isCompact]);

  const handleSelectService = (service: Service) => {
    setSelectedService(service);
    if (role !== "guest" && selectedBarberId !== null && selectedBarberId >= 0) {
      setCurrentStep(3);
    } else {
      setCurrentStep(2);
    }
  };

  const handleSelectBarber = (barberIdToSet: number) => {
    setBarberId(barberIdToSet);
    setCurrentStep(3);
  };

  const handleSlotClick = useCallback(
    (appt: Appointment, evts: CalendarEvent[]) => {
      // Preservar la fecha y hora seleccionada
      const slotDate = new Date(`${appt.date}T${appt.start_time}:00-03:00`);
      savedScrollY.current = window.scrollY;
      closeDetail();
      openReservar(slotDate, evts);
    },
    [openReservar, closeDetail]
  );

  const handleCloseReservar = useCallback(() => {
    closeReservar();
    if (role !== "guest") {
      setSelectedService(null);
    }
  }, [closeReservar, role]);

  const handleEventClick = useCallback(
    (appt: Appointment) => {
      if (role !== "guest") {
        savedScrollY.current = window.scrollY;
        handleCloseReservar();
        openDetail(appt);
      }
    },
    [role, openDetail, handleCloseReservar]
  );

  const handleAppointmentCreated = () => {
    triggerCalendarRefresh();
  };

  const handleResetFlow = () => {
    savedScrollY.current = null;
    handleCloseReservar();
    setSelectedService(null);
    if (role === "guest") {
      setBarberId(-1);
      setCurrentStep(1);
    } else {
      setCurrentStep(3);
    }
  };

  const handleStepClick = (step: 1 | 2 | 3) => {
    if (calendarHidden) {
      savedScrollY.current = null;
      handleCloseReservar();
      closeDetail();
    }
    setCurrentStep(step);
  };

  const handleBack = () => {
    if (isReservarOpen) handleCloseReservar();
    if (isDetailOpen) closeDetail();
  };

  return (
    <div className="p-4 md:p-6 w-full max-w-[1720px] mx-auto min-h-screen">
      {/* Título de la pantalla */}
      <h1 className="text-3xl font-extrabold mb-4 text-center tracking-tight text-[var(--foreground)]">
        Reserva tu turno
      </h1>

      {/* 🌟 Stepper Interactivo Premium */}
      <div className="max-w-xl mx-auto mb-8 mt-2 px-2">
        <div className="flex items-center justify-between relative">
          {/* Línea gris de fondo */}
          <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[2px] bg-slate-800 -z-10 rounded-full" />

          {/* Línea dorada de progreso */}
          <div
            className="absolute left-0 top-1/2 -translate-y-1/2 h-[2px] bg-[var(--accent)] transition-all duration-500 ease-out -z-10 rounded-full shadow-[0_0_8px_rgba(223,186,115,0.5)]"
            style={{
              width: currentStep === 1 ? "0%" : currentStep === 2 ? "50%" : "100%",
            }}
          />

          {/* Pasos interactivos */}
          {[
            { stepNum: 1, label: "1. Servicio", canClick: true },
            { stepNum: 2, label: "2. Barbero", canClick: Boolean(selectedService) || role !== "guest" },
            {
              stepNum: 3,
              label: "3. Fecha y Hora",
              canClick: (Boolean(selectedService) && selectedBarberId >= 0) || role !== "guest",
            },
          ].map((s) => {
            const isCompleted = currentStep > s.stepNum;
            const isActive = currentStep === s.stepNum;
            return (
              <button
                key={s.stepNum}
                type="button"
                disabled={!s.canClick}
                onClick={() => {
                  if (s.canClick) handleStepClick(s.stepNum as 1 | 2 | 3);
                }}
                className={`flex flex-col items-center gap-2 bg-[var(--background)] px-2 transition-transform ${
                  s.canClick ? "cursor-pointer hover:scale-105" : "cursor-not-allowed opacity-60"
                }`}
              >
                <div
                  className={`w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center font-bold text-xs md:text-sm transition-all duration-300 border-2 ${
                    isCompleted
                      ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--background)] shadow-[0_0_15px_rgba(223,186,115,0.4)]"
                      : isActive
                      ? "bg-[var(--background)] border-[var(--accent)] text-[var(--accent)] shadow-[0_0_15px_rgba(223,186,115,0.3)] scale-110"
                      : "bg-[var(--background)] border-slate-700 text-slate-500"
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : s.stepNum}
                </div>
                <span
                  className={`text-[10px] md:text-xs font-bold tracking-wider uppercase transition-colors duration-300 ${
                    isActive || isCompleted ? "text-[var(--accent)]" : "text-slate-500"
                  }`}
                >
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* CONTENIDO SEGÚN PASO ACTIVO */}
      <div className="w-full mx-auto">
        {/* PASO 1: Elegir Servicio */}
        {currentStep === 1 && (
          <ServiceSelectionCards
            services={services}
            selectedServiceId={selectedService?.id ?? null}
            onSelectService={handleSelectService}
          />
        )}

        {/* PASO 2: Elegir Barbero */}
        {currentStep === 2 && (
          <BarberSelectionCards
            barbers={initialBarbers}
            selectedBarberId={selectedBarberId}
            onSelectBarber={handleSelectBarber}
            onBack={() => setCurrentStep(1)}
            selectedServiceName={selectedService?.name}
          />
        )}

        {/* PASO 3: Calendario Interactivo con Split-View */}
        {currentStep === 3 && (
          <div className="animate-fade-in">
            {/* Layout Principal: Calendario (Izquierda) + Panel Dinámico (Derecha en Desktop) */}
            <div
              className={`flex flex-col lg:flex-row items-stretch w-full relative transition-all duration-300 ${
                showSidePanel ? "gap-6" : "gap-0"
              }`}
            >
              {/* Columna Izquierda: Calendario interactivo (se oculta, sin desmontarse, detrás de la vista compacta) */}
              <div
                data-testid="turno-calendar"
                className={`w-full transition-all duration-300 ease-out min-w-0 flex-col ${
                  calendarHidden ? "hidden" : "flex"
                }`}
                style={{
                  flex: showSidePanel ? "1 1 0%" : "1 1 100%",
                }}
              >
                <div className="bg-[var(--background)] rounded-2xl overflow-hidden shadow-xl border border-[var(--foreground)]/10 h-full">
                  <CustomCalendar
                    key={`cal-${selectedBarberId}`}
                    selectedBarberId={selectedBarberId}
                    barbers={initialBarbers}
                    role={role}
                    isMobile={calendarIsMobile}
                    onSlotClick={handleSlotClick}
                    onEventClick={handleEventClick}
                    refreshSignal={calendarRefreshSignal}
                  />
                </div>
              </div>

              {/* Columna Derecha: Panel de Reserva / Detalle en Desktop con deslizamiento suave */}
              {!isCompact && (
                <div
                  className={`transition-all duration-300 ease-out shrink-0 self-stretch overflow-x-clip ${
                    panelOpen
                      ? "w-[400px] xl:w-[440px] opacity-100 translate-x-0 pointer-events-auto"
                      : "w-0 opacity-0 translate-x-8 pointer-events-none overflow-hidden"
                  }`}
                  style={{
                    transitionProperty: "width, opacity, transform",
                  }}
                >
                  <div className="w-[400px] xl:w-[440px] sticky top-[calc(var(--navbar-height,105px)+1rem)] max-h-[calc(100dvh-var(--navbar-height,105px)-2rem)] flex flex-col">
                    {isReservarOpen && (
                      <BookingSplitPanel
                        onClose={handleCloseReservar}
                        selectedDate={selectedDate}
                        selectedBarber={selectedBarber?.name || ""}
                        selectedBarberId={selectedBarberId}
                        events={events}
                        barbers={initialBarbers}
                        selectedService={selectedService}
                        onServiceChange={setSelectedService}
                        onSelectAnotherService={() => setCurrentStep(1)}
                        onSelectAnotherBarber={() => setCurrentStep(2)}
                        onResetFlow={handleResetFlow}
                        onAppointmentCreated={handleAppointmentCreated}
                        revealOnMount
                      />
                    )}
                    {isDetailOpen && selectedAppointment && (
                      <AppointmentDetailsSplitPanel
                        key={selectedAppointment.id}
                        onClose={closeDetail}
                        appointment={selectedAppointment}
                        barbers={initialBarbers}
                        onAppointmentChanged={triggerCalendarRefresh}
                        revealOnMount
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Vista en pantalla para < 1024px: reemplaza al calendario */}
            {calendarHidden && (
              <TurnoInlineView onBack={handleBack}>
                {isReservarOpen && (
                  <BookingSplitPanel
                    onClose={handleCloseReservar}
                    selectedDate={selectedDate}
                    selectedBarber={selectedBarber?.name || ""}
                    selectedBarberId={selectedBarberId}
                    events={events}
                    barbers={initialBarbers}
                    selectedService={selectedService}
                    onServiceChange={setSelectedService}
                    onSelectAnotherService={() => {
                      savedScrollY.current = null;
                      handleCloseReservar();
                      setCurrentStep(1);
                    }}
                    onSelectAnotherBarber={() => {
                      savedScrollY.current = null;
                      handleCloseReservar();
                      setCurrentStep(2);
                    }}
                    onResetFlow={handleResetFlow}
                    onAppointmentCreated={handleAppointmentCreated}
                  />
                )}
                {isDetailOpen && selectedAppointment && (
                  <AppointmentDetailsSplitPanel
                    key={selectedAppointment.id}
                    onClose={closeDetail}
                    appointment={selectedAppointment}
                    barbers={initialBarbers}
                    onAppointmentChanged={triggerCalendarRefresh}
                  />
                )}
              </TurnoInlineView>
            )}
          </div>
        )}
      </div>

      {/* Animaciones CSS locales */}
      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-in {
          animation: fadeIn 350ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </div>
  );
}
