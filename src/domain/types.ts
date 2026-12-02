export type Cents = number;
export type ISODate = string;
export type YearMonth = string;
export type Method = 'pix_debit' | 'credit' | 'cash';
export type TxType = 'expense' | 'income' | 'transfer';
export interface Account { id: string; name: string; type: 'bank' | 'cash'; initialBalance: Cents }
export interface CreditCard { id: string; name: string; closingDay: number; dueDay: number; limit?: Cents; payFromAccountId: string }
export interface Category { id: string; name: string; icon: string; color: string; kind: 'expense' | 'income'; archived: boolean }
export interface Installment { groupId: string; index: number /*1-based*/; count: number; totalAmount: Cents }
export interface Transaction {
  id: string; type: TxType; amount: Cents; date: ISODate; categoryId?: string; description?: string;
  method?: Method;            // expenses/income only
  accountId?: string;         // expense pix_debit/cash, income, transfer source
  toAccountId?: string;       // account→account transfer
  cardId?: string; billMonth?: YearMonth; // credit expense, or bill payment transfer
  installment?: Installment; recurringId?: string; createdAt: number;
}
export interface Recurring { id: string; type: 'expense' | 'income'; amount: Cents; categoryId: string; method: Method; accountId?: string; cardId?: string; dayOfMonth: number; description: string; active: boolean; expected: boolean; skipped: YearMonth[] }
export interface Budget { categoryId: string; monthlyLimit: Cents }
export interface Goal { id: string; name: string; target: Cents; deadline?: ISODate; icon: string; color: string; isEmergencyFund: boolean }
export interface GoalContribution { id: string; goalId: string; amount: Cents; date: ISODate }
/** A user-uploaded logo, downscaled to a small PNG data URL. */
export interface CustomLogo { id: string; dataUrl: string }
export interface Settings {
  themeId: string; lastBackupAt: number | null; onboardingDone: boolean; backupReminderDays: number; persistGranted: boolean | null; totalBudget?: Cents;
  /** Uploaded logos; absent on older data. */
  logos?: CustomLogo[];
  /** Selected logo id; absent or unknown → the default fox. */
  logoId?: string;
}
export interface AppData { accounts: Account[]; cards: CreditCard[]; categories: Category[]; transactions: Transaction[]; recurring: Recurring[]; budgets: Budget[]; goals: Goal[]; goalContributions: GoalContribution[]; settings: Settings }
