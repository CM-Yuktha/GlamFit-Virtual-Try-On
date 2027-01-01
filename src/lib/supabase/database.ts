export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type LookRow = {
  id: string;
  user_id: string;
  title: string;
  kind: "makeup" | "clothes";
  settings: Json;
  source_path: string;
  result_path: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      looks: {
        Row: LookRow;
        Insert: Omit<LookRow, "created_at"> & { created_at?: string };
        Update: Partial<Omit<LookRow, "id" | "user_id">>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
