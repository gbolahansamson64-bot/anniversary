import { NextResponse } from "next/server"; import { privateCookieName } from "@/lib/private-session";
export async function POST(){const response=NextResponse.json({ok:true});response.cookies.set(privateCookieName(),"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0});return response;}
