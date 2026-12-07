import { cookies } from "next/headers";
import AccessGate from "@/components/access-gate";
import PrivateSpace from "@/components/private-space";
import { relationship } from "@/config/relationship";
import { isValidSession, sessionCookieName } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const jar = await cookies();
  const authenticated = isValidSession(jar.get(sessionCookieName())?.value);
  return authenticated ? <PrivateSpace relationship={relationship} /> : <AccessGate />;
}
