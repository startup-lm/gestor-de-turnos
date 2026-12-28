import { Formats } from 'react-big-calendar';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Range = { start: Date; end: Date };

const time = (date: Date) => format(date, 'HH:mm');
const timeRange = ({ start, end }: Range) => `${time(start)} \u2013 ${time(end)}`;

export const formats: Formats = {
  dayRangeHeaderFormat: (
    range: { start: Date; end: Date }
  ) => {
    const { start, end } = range;
    const sd = format(start, 'd', { locale: es });
    const ed = format(end,   'd', { locale: es });
    const sm = format(start, 'MMMM', { locale: es });
    const em = format(end,   'MMMM', { locale: es });
    const from = sm === em ? sd : `${sd} de ${sm}`;
    return `Semana del ${from} al ${ed} de ${em}`;
  },
  dayHeaderFormat: (
    date: Date
  ) => capitalize(
    format(date, "EEEE d 'de' MMMM", { locale: es })
  ),
  dayFormat: (date: Date) =>
    capitalize(format(date, 'EEEE d', { locale: es })),
  timeGutterFormat: time,
  agendaTimeFormat: time,
  eventTimeRangeFormat: timeRange,
  selectRangeFormat: timeRange,
  agendaTimeRangeFormat: timeRange,
  eventTimeRangeStartFormat: ({ start }: Range) => `${time(start)} \u2013 `,
  eventTimeRangeEndFormat: ({ end }: Range) => ` \u2013 ${time(end)}`,
};
