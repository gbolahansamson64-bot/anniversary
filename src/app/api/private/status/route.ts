import { type NextRequest, NextResponse } from "next/server"; import { isValidPrivateSession, privateCookieName } from "@/lib/private-session";
export const dynamic="force-dynamic";
export function GET(request:NextRequest){let valid=false;try{valid=isValidPrivateSession(request.cookies.get(privateCookieName())?.value);}catch{}return NextResponse.json({authenticated:valid},{status:valid?200:401,headers:{"Cache-Control":"no-store"}});}
