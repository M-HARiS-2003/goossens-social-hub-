export type ServiceRequestStatus = 'new' | 'in_progress' | 'resolved';
export type ServiceRequestType =
  | 'breakdown'
  | 'maintenance'
  | 'inspection'
  | 'part'
  | 'other';
export type MachineCategory =
  | 'forklift'
  | 'pallet_truck'
  | 'stacker'
  | 'reach_truck'
  | 'tractor'
  | 'charger_other';
export type MachineBrand = 'still' | 'ep_equipment' | 'baoli' | 'other';
export type OperationalStatus = 'stopped' | 'usable';

export interface ServiceRequestItem {
  id: string;
  referenceNo: string;
  machineCode: string;
  machineCategory: MachineCategory;
  machineBrand: MachineBrand;
  operationalStatus: OperationalStatus;
  requestType: ServiceRequestType;
  companyLocation: string;
  hourMeter: number | null;
  contactName: string;
  contactPhone: string;
  description: string;
  photoUrls: string[];
  status: ServiceRequestStatus;
  createdAt: string;
}

export interface CreateServiceRequestInput {
  machineCode: string;
  machineCategory: MachineCategory;
  machineBrand: MachineBrand;
  operationalStatus: OperationalStatus;
  requestType: ServiceRequestType;
  companyLocation: string;
  hourMeter: number | null;
  contactName: string;
  contactPhone: string;
  description: string;
  photoUrls: string[];
}
