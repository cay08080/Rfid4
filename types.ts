
export enum BundleStatus {
  YARD = 'YARD',
  LOADING = 'LOADING',
  SHIPPED = 'SHIPPED',
  MISSING = 'MISSING'
}

export interface Bundle {
  id: string;
  epc: string;
  weight: number;
  material: string;
  profile?: string;
  standard?: string;
  length: string;
  status: BundleStatus;
  lastSeen: string;
  location?: {
    lat: number;
    lng: number;
    zone: string;
  };
}

export interface InventoryStats {
  total: number;
  inYard: number;
  loading: number;
  shipped: number;
}
