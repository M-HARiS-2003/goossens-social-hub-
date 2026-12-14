import { NextResponse } from 'next/server';
import {
  deleteServiceRequest,
  updateServiceRequestStatus,
} from '@/lib/service-requests/store';
import type { ServiceRequestStatus } from '@/lib/service-requests/types';

export const dynamic = 'force-dynamic';

const VALID_STATUSES: ServiceRequestStatus[] = ['new', 'in_progress', 'resolved'];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { status?: string };
  try {
    body = (await request.json()) as { status?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const nextStatus = body.status as ServiceRequestStatus;
  if (!VALID_STATUSES.includes(nextStatus)) {
    return NextResponse.json({ error: 'Invalid status value.' }, { status: 400 });
  }

  try {
    const result = await updateServiceRequestStatus(id, nextStatus);
    if (!result.item) {
      return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update submission.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const result = await deleteServiceRequest(id);
    if (!result.deleted) {
      return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete submission.' },
      { status: 500 }
    );
  }
}
