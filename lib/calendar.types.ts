export interface Rule {
  work?: number;
  off?: number;
  date: string;
  start: string;
  end: string;
  before: number;
  after: number;
}
export interface Adjustment {
  key: string;
  date: string;
  start: string;
  end: string;
}
export interface Event {
  id: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
}
export interface Agenda {
  rules: Rule[];
  adjustments: Adjustment[];
  events: Event[];
  leaves: string[];
}
export const empty: Agenda = {
  rules: [],
  adjustments: [],
  events: [],
  leaves: [],
};
export interface Shift {
  key: string;
  date: string;
  start: number;
  end: number;
  before: number;
  after: number;
}
