export interface EarningRecord {
  id: string;
  ownerId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TotalsSummary {
  dailyTotal: number;
  monthlyTotal: number;
  grandTotal: number;
  dailyCount: number;
  monthlyCount: number;
  totalCount: number;
}

export type ReportActionType = 'add' | 'edit' | 'delete';

export interface ActionReport {
  id: string;
  type: ReportActionType;
  title: string;
  details: string;
  timestampLabel: string;
}

export type EarningsFilter = 'all' | 'today' | 'month';

export type AppTab = 'home' | 'history' | 'months' | 'account';
