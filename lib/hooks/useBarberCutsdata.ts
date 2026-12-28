import { useState, useEffect, useMemo } from "react";
import { getTotalAndRevenueForAllBarbers } from "@/lib/repository/appointments";
import { getBarbers } from "@/lib/repository/barbers";
import { Barber } from "@/lib/types/Barbers";

export interface PieData {
  name: string;
  value: number;
};

export interface BarberTotalData {
  totalAppt:     number;
  totalRevenue:  number;
};

export interface BarberTotals {
  barberId: number;
  totalAppt: number;
  totalRevenue: number;
  /** Comisión calculada en el servidor con el % congelado al cobrar */
  totalCommission: number;
  /** Turnos que ya terminaron en el período, cobrados o no (sin bloqueos) */
  pastAppt: number;
};

export type PaymentMethodTotals = Record<string, number>;

export function useBarberCutsData(startDate: Date, endDate: Date, initialBarbers?: Barber[]) {
  const [summary, setSummary] = useState<BarberTotalData>({ totalAppt: 0, totalRevenue: 0 });
  const [paymentTotals, setPaymentTotals] = useState<PaymentMethodTotals>({});
  const [barberTotals, setBarberTotals] = useState<BarberTotals[]>([]);
  const [fetchedBarbers, setFetchedBarbers] = useState<Barber[] | null>(null);
  // El efecto de respaldo depende de este booleano, no del array, que puede ser nuevo en cada render
  const needsBarbers = !initialBarbers || initialBarbers.length === 0;

  useEffect(() => {
    let mounted = true;
    (async () => {
      const response = await getTotalAndRevenueForAllBarbers(startDate, endDate);
      if (!mounted) return;
      const totals: BarberTotals[] = response.barberTotals || [];
      const payTotals: PaymentMethodTotals = response.paymentMethodTotals || {};
      const totalApptAll = totals.reduce((sum, t) => sum + t.totalAppt, 0);
      const totalRevenueAll = totals.reduce((sum, t) => sum + t.totalRevenue, 0);

      setSummary({ totalAppt: totalApptAll, totalRevenue: totalRevenueAll });
      setPaymentTotals(payTotals);
      setBarberTotals(totals);
    })();
    return () => {
      mounted = false;
    };
  }, [startDate, endDate]);

  useEffect(() => {
    if (!needsBarbers) return;
    let mounted = true;
    (async () => {
      const barbers: Barber[] = await getBarbers();
      if (mounted) setFetchedBarbers(barbers);
    })();
    return () => {
      mounted = false;
    };
  }, [needsBarbers]);

  const pieData = useMemo<PieData[]>(() => {
    const barbers = needsBarbers ? fetchedBarbers : initialBarbers;
    if (!barbers) return [];
    return barberTotals.map((t) => {
      const barber = barbers.find((b) => b.id === t.barberId);
      return {
        name: barber ? barber.name : "Desconocido",
        value: t.pastAppt ?? 0,
      };
    });
  }, [barberTotals, needsBarbers, fetchedBarbers, initialBarbers]);

  return { summary, pieData, paymentTotals, barberTotals };
}
