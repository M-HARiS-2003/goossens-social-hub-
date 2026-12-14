import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase/server';
import type {
  CreateServiceRequestInput,
  MachineBrand,
  MachineCategory,
  OperationalStatus,
  ServiceRequestItem,
  ServiceRequestStatus,
  ServiceRequestType,
} from './types';

export type StorageMode = 'supabase' | 'local';

const LOCAL_DATA_DIR = path.join(process.cwd(), 'data');
const LOCAL_DATA_FILE = path.join(LOCAL_DATA_DIR, 'service-requests-local.json');

interface DbServiceRequestRow {
  id: string;
  reference_no: string;
  machine_code: string;
  machine_category?: string | null;
  machine_brand?: string | null;
  operational_status?: string | null;
  request_type?: string | null;
  company_location?: string | null;
  hour_meter?: number | null;
  contact_name: string;
  contact_phone: string;
  description: string | null;
  photo_urls: string[] | null;
  status: ServiceRequestStatus | string;
  created_at: string;
}

function normalizeRequestType(raw: unknown): ServiceRequestType {
  if (
    raw === 'breakdown' ||
    raw === 'maintenance' ||
    raw === 'inspection' ||
    raw === 'part' ||
    raw === 'other'
  ) {
    return raw;
  }
  return 'breakdown';
}

function normalizeMachineCategory(raw: unknown): MachineCategory {
  if (
    raw === 'forklift' ||
    raw === 'pallet_truck' ||
    raw === 'stacker' ||
    raw === 'reach_truck' ||
    raw === 'tractor' ||
    raw === 'charger_other'
  ) {
    return raw;
  }
  return 'forklift';
}

function normalizeMachineBrand(raw: unknown): MachineBrand {
  if (raw === 'still' || raw === 'ep_equipment' || raw === 'baoli' || raw === 'other') {
    return raw;
  }
  return 'still';
}

function normalizeOperationalStatus(raw: unknown): OperationalStatus {
  return raw === 'stopped' ? 'stopped' : 'usable';
}

function mapDbRow(row: DbServiceRequestRow): ServiceRequestItem {
  const status: ServiceRequestStatus =
    row.status === 'in_progress' || row.status === 'resolved' ? row.status : 'new';

  return {
    id: String(row.id),
    referenceNo: String(row.reference_no || ''),
    machineCode: String(row.machine_code || ''),
    machineCategory: normalizeMachineCategory(row.machine_category),
    machineBrand: normalizeMachineBrand(row.machine_brand),
    operationalStatus: normalizeOperationalStatus(row.operational_status),
    requestType: normalizeRequestType(row.request_type),
    companyLocation: String(row.company_location || ''),
    hourMeter:
      typeof row.hour_meter === 'number' && Number.isFinite(row.hour_meter)
        ? Math.max(0, Math.round(row.hour_meter))
        : null,
    contactName: String(row.contact_name || ''),
    contactPhone: String(row.contact_phone || ''),
    description: String(row.description || ''),
    photoUrls: Array.isArray(row.photo_urls)
      ? row.photo_urls.filter((u): u is string => typeof u === 'string' && u.length > 0)
      : [],
    status,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    (msg.includes('relation') && msg.includes('does not exist'))
  );
}

function formatReferenceNo(year: number, seq: number): string {
  return `M-${year}-${String(seq).padStart(3, '0')}`;
}

function parseMaxSeqForYear(refs: string[], year: number): number {
  const prefix = `M-${year}-`;
  let max = 0;
  for (const r of refs) {
    if (!r.startsWith(prefix)) continue;
    const n = Number.parseInt(r.slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max;
}

async function readLocalRequests(): Promise<ServiceRequestItem[]> {
  try {
    const raw = await fs.readFile(LOCAL_DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((row) => {
      const r = row as Partial<ServiceRequestItem>;
      return {
        id: String(r.id || ''),
        referenceNo: String(r.referenceNo || ''),
        machineCode: String(r.machineCode || ''),
        machineCategory: normalizeMachineCategory(r.machineCategory),
        machineBrand: normalizeMachineBrand(r.machineBrand),
        operationalStatus: normalizeOperationalStatus(r.operationalStatus),
        requestType: normalizeRequestType(r.requestType),
        companyLocation: String(r.companyLocation || ''),
        hourMeter:
          typeof r.hourMeter === 'number' && Number.isFinite(r.hourMeter)
            ? Math.max(0, Math.round(r.hourMeter))
            : null,
        contactName: String(r.contactName || ''),
        contactPhone: String(r.contactPhone || ''),
        description: String(r.description || ''),
        photoUrls: Array.isArray(r.photoUrls) ? r.photoUrls : [],
        status:
          r.status === 'in_progress' || r.status === 'resolved' ? r.status : 'new',
        createdAt: String(r.createdAt || new Date().toISOString()),
      };
    });
  } catch {
    return [];
  }
}

async function writeLocalRequests(items: ServiceRequestItem[]): Promise<void> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  await fs.writeFile(LOCAL_DATA_FILE, JSON.stringify(items, null, 2), 'utf8');
}

export async function listServiceRequests(): Promise<{
  items: ServiceRequestItem[];
  storageMode: StorageMode;
}> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('service_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error) {
        return {
          items: ((data || []) as DbServiceRequestRow[]).map(mapDbRow),
          storageMode: 'supabase',
        };
      }

      if (!isMissingTableError(error)) {
        throw new Error(error.message);
      }
    } catch (err) {
      throw err;
    }
  }

  const localItems = await readLocalRequests();
  localItems.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { items: localItems, storageMode: 'local' };
}

export async function createServiceRequest(input: CreateServiceRequestInput): Promise<{
  item: ServiceRequestItem;
  storageMode: StorageMode;
}> {
  const year = new Date().getFullYear();

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data: existingRefs, error: refErr } = await supabase
        .from('service_requests')
        .select('reference_no')
        .like('reference_no', `M-${year}-%`);

      if (!refErr) {
        const refs = ((existingRefs || []) as Array<{ reference_no: string }>).map(
          (r) => r.reference_no
        );
        const nextSeq = parseMaxSeqForYear(refs, year) + 1;
        const referenceNo = formatReferenceNo(year, nextSeq);

        const { data: inserted, error: insertErr } = await supabase
          .from('service_requests')
          .insert({
            reference_no: referenceNo,
            machine_code: input.machineCode,
            machine_category: input.machineCategory,
            machine_brand: input.machineBrand,
            operational_status: input.operationalStatus,
            request_type: input.requestType,
            company_location: input.companyLocation,
            hour_meter: input.hourMeter,
            contact_name: input.contactName,
            contact_phone: input.contactPhone,
            description: input.description,
            photo_urls: input.photoUrls,
            status: 'new',
          })
          .select('*')
          .single();

        if (insertErr || !inserted) {
          throw new Error(insertErr?.message || 'Failed to save service request.');
        }

        return {
          item: mapDbRow(inserted as DbServiceRequestRow),
          storageMode: 'supabase',
        };
      }

      if (!isMissingTableError(refErr)) {
        throw new Error(refErr.message);
      }
    } catch (err) {
      throw err;
    }
  }

  const localItems = await readLocalRequests();
  const nextSeq =
    parseMaxSeqForYear(
      localItems.map((i) => i.referenceNo),
      year
    ) + 1;
  const item: ServiceRequestItem = {
    id: crypto.randomUUID(),
    referenceNo: formatReferenceNo(year, nextSeq),
    machineCode: input.machineCode,
    machineCategory: input.machineCategory,
    machineBrand: input.machineBrand,
    operationalStatus: input.operationalStatus,
    requestType: input.requestType,
    companyLocation: input.companyLocation,
    hourMeter: input.hourMeter,
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    description: input.description,
    photoUrls: input.photoUrls,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  await writeLocalRequests([item, ...localItems]);
  return { item, storageMode: 'local' };
}

export async function updateServiceRequestStatus(
  id: string,
  status: ServiceRequestStatus
): Promise<{ item: ServiceRequestItem | null; storageMode: StorageMode }> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase
        .from('service_requests')
        .update({ status })
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (!error) {
        return {
          item: data ? mapDbRow(data as DbServiceRequestRow) : null,
          storageMode: 'supabase',
        };
      }

      if (!isMissingTableError(error)) {
        throw new Error(error.message);
      }
    } catch (err) {
      throw err;
    }
  }

  const localItems = await readLocalRequests();
  let updated: ServiceRequestItem | null = null;
  const next = localItems.map((row) => {
    if (row.id !== id) return row;
    updated = { ...row, status };
    return updated;
  });

  if (updated) {
    await writeLocalRequests(next);
  }
  return { item: updated, storageMode: 'local' };
}

export async function deleteServiceRequest(
  id: string
): Promise<{ deleted: boolean; storageMode: StorageMode }> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { error } = await supabase.from('service_requests').delete().eq('id', id);

      if (!error) {
        return { deleted: true, storageMode: 'supabase' };
      }

      if (!isMissingTableError(error)) {
        throw new Error(error.message);
      }
    } catch (err) {
      throw err;
    }
  }

  const localItems = await readLocalRequests();
  const next = localItems.filter((row) => row.id !== id);
  const deleted = next.length !== localItems.length;
  if (deleted) {
    await writeLocalRequests(next);
  }
  return { deleted, storageMode: 'local' };
}
