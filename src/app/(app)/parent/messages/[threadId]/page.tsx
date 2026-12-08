import { notFound, redirect } from "next/navigation";

import { MessageThreadView } from "@/components/messages/message-thread-view";
import { getSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getRealMessagesForBooking } from "@/lib/messages/queries";
import { getBookedTherapistInfo } from "@/lib/therapist/booked-names";

export default async function ParentMessageThreadPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { threadId } = await params;
  const supabase = await createClient();

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, parent_id, therapist_id")
    .eq("id", threadId)
    .maybeSingle();

  // Booking-scoped resource: only the parent on this specific booking may view it.
  if (!booking || booking.parent_id !== session.userId) notFound();

  // Not the discovery view: it drops a therapist who stops being bookable,
  // and the parent would then see "Therapist" in a thread with someone they
  // know. The id comes from the parent's own RLS-checked booking above.
  const [therapistInfo, messages] = await Promise.all([
    getBookedTherapistInfo([booking.therapist_id]),
    getRealMessagesForBooking(threadId),
  ]);

  return (
    <MessageThreadView
      bookingId={threadId}
      backHref="/parent/messages"
      currentUserId={session.userId}
      counterpartName={therapistInfo.get(booking.therapist_id)?.displayName ?? "Therapist"}
      counterpartRole="Therapist"
      messages={messages}
    />
  );
}
