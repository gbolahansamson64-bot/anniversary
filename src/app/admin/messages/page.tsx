import MessagesView from "@/components/admin/admin-messages";
import { relationship } from "@/config/relationship";

export default function Page() {
  return <MessagesView herName={relationship.girlfriendName} />;
}