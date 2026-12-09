import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { isValidPrivateSession, privateCookieName } from "@/lib/private-session";
export function requirePrivate(request: NextRequest) { let allowed=false; try { allowed=isValidPrivateSession(request.cookies.get(privateCookieName())?.value); } catch { allowed=false; } return allowed?null:NextResponse.json({message:"Unlock the Private Relationship Space first."},{status:401}); }
