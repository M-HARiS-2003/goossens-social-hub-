import { PublicQrForm } from '@/components/PublicQrForm';

export default async function MachineQrFormPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decoded = decodeURIComponent(code || '');
  return <PublicQrForm initialMachineCode={decoded} />;
}
