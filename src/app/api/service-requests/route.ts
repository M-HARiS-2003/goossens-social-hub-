import { NextResponse } from 'next/server';
import { createServiceRequest, listServiceRequests } from '@/lib/service-requests/store';
import type {
  MachineBrand,
  MachineCategory,
  OperationalStatus,
  ServiceRequestType,
} from '@/lib/service-requests/types';

export const dynamic = 'force-dynamic';

const VALID_REQUEST_TYPES = new Set<ServiceRequestType>([
  'breakdown',
  'maintenance',
  'inspection',
  'part',
  'other',
]);
const VALID_MACHINE_CATEGORIES = new Set<MachineCategory>([
  'forklift',
  'pallet_truck',
  'stacker',
  'reach_truck',
  'tractor',
  'charger_other',
]);
const VALID_MACHINE_BRANDS = new Set<MachineBrand>([
  'still',
  'ep_equipment',
  'baoli',
  'other',
]);

interface CreateRequestBody {
  machineCode?: string;
  machineCategory?: string;
  machineBrand?: string;
  operationalStatus?: string;
  requestType?: string;
  companyLocation?: string;
  hourMeter?: number | string | null;
  contactName?: string;
  contactPhone?: string;
  description?: string;
  photoUrls?: string[];
  website?: string; // Honeypot field
}

export async function GET() {
  try {
    const data = await listServiceRequests();
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        items: [],
        storageMode: 'local',
        error: err instanceof Error ? err.message : 'Failed to load service requests.',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let body: CreateRequestBody;
  try {
    body = (await request.json()) as CreateRequestBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  // Silently accept & discard spam submissions that fill the hidden honeypot input
  if (body.website && body.website.trim().length > 0) {
    return NextResponse.json(
      {
        item: {
          id: 'ignored',
          referenceNo: 'M-2026-000',
          machineCode: '',
          machineCategory: 'forklift',
          machineBrand: 'still',
          operationalStatus: 'usable',
          requestType: 'breakdown',
          companyLocation: '',
          hourMeter: null,
          contactName: '',
          contactPhone: '',
          description: '',
          photoUrls: [],
          status: 'new',
          createdAt: new Date().toISOString(),
        },
        storageMode: 'local',
      },
      { status: 201 }
    );
  }

  const machineCode = String(body.machineCode || '')
    .trim()
    .toUpperCase()
    .slice(0, 32);
  const rawType = String(body.requestType || 'breakdown').trim() as ServiceRequestType;
  const requestType: ServiceRequestType = VALID_REQUEST_TYPES.has(rawType)
    ? rawType
    : 'breakdown';
  const rawCategory = String(body.machineCategory || 'forklift').trim() as MachineCategory;
  const machineCategory: MachineCategory = VALID_MACHINE_CATEGORIES.has(rawCategory)
    ? rawCategory
    : 'forklift';
  const rawBrand = String(body.machineBrand || 'still').trim() as MachineBrand;
  const machineBrand: MachineBrand = VALID_MACHINE_BRANDS.has(rawBrand)
    ? rawBrand
    : 'still';
  const operationalStatus: OperationalStatus =
    body.operationalStatus === 'stopped' ? 'stopped' : 'usable';
  const companyLocation = String(body.companyLocation || '').trim().slice(0, 160);
  const contactName = String(body.contactName || '').trim().slice(0, 120);
  const contactPhone = String(body.contactPhone || '').trim().slice(0, 48);
  const description = String(body.description || '').trim().slice(0, 2000);
  const photoUrls = Array.isArray(body.photoUrls)
    ? body.photoUrls
        .filter((u): u is string => typeof u === 'string' && u.startsWith('https://'))
        .slice(0, 3)
    : [];

  let hourMeter: number | null = null;
  if (
    body.hourMeter !== undefined &&
    body.hourMeter !== null &&
    String(body.hourMeter).trim() !== ''
  ) {
    const parsed = Number(String(body.hourMeter).trim());
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000) {
      return NextResponse.json(
        { error: 'Hour meter must be a valid non-negative number.' },
        { status: 400 }
      );
    }
    hourMeter = Math.round(parsed);
  }

  if (!machineCode) {
    return NextResponse.json({ error: 'Machine code is required.' }, { status: 400 });
  }
  if (!companyLocation) {
    return NextResponse.json(
      { error: 'Company / location is required.' },
      { status: 400 }
    );
  }
  if (!contactName) {
    return NextResponse.json({ error: 'Name is required.' }, { status: 400 });
  }
  if (!contactPhone) {
    return NextResponse.json({ error: 'Phone number is required.' }, { status: 400 });
  }
  if (!description && photoUrls.length === 0) {
    return NextResponse.json(
      { error: 'Please add an issue description or at least 1 photo.' },
      { status: 400 }
    );
  }

  try {
    const result = await createServiceRequest({
      machineCode,
      machineCategory,
      machineBrand,
      operationalStatus,
      requestType,
      companyLocation,
      hourMeter,
      contactName,
      contactPhone,
      description,
      photoUrls,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save service request.' },
      { status: 500 }
    );
  }
}
