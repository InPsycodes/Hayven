import { ClinicSidebar } from "@/components/layout/clinic-sidebar";
import { getOwnedClinics, requireClinicOwner } from "@/lib/clinic-workspace/access";

export default async function ClinicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clinicId: string }>;
}) {
  const { clinicId } = await params;
  const { session, clinic } = await requireClinicOwner(clinicId);
  const others = (await getOwnedClinics(session.userId)).filter((c) => c.id !== clinic.id);

  return (
    <div className="flex min-h-dvh w-full flex-col md:flex-row">
      <ClinicSidebar
        clinicId={clinic.id}
        clinicName={clinic.name}
        userName={session.name}
        isTherapist={session.role === "therapist"}
        otherClinics={others}
      />
      <main id="main" className="min-w-0 flex-1 pb-20 md:pb-0">
        {children}
      </main>
    </div>
  );
}
