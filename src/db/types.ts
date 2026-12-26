export type SqlValue = string | number | null;
export type Row = Record<string, SqlValue>;

export interface Tx {
  execute(sql: string, params?: SqlValue[]): Promise<Row[]>;
}

export interface Db extends Tx {
  /** Commits when `fn` resolves; rolls back and rethrows when it rejects. */
  transaction(fn: (tx: Tx) => Promise<void>): Promise<void>;
}
