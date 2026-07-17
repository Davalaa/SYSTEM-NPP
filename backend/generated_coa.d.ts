import { AccountType } from '@prisma/client';
export interface CoaEntry {
    code: string;
    name: string;
    type: AccountType;
    isHeader: boolean;
    parentCode: string | null;
}
export declare const CHART_OF_ACCOUNTS: CoaEntry[];
