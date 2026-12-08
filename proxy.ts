import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth/session-token";

const PUBLIC_AUTH_PATH = "/entrar";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === PUBLIC_AUTH_PATH) {
    return NextResponse.next();
  }

  const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(rawToken);

  if (!session) {
    const loginUrl = new URL(PUBLIC_AUTH_PATH, request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|.*\\.png$|manifest\\.webmanifest$|icon\\.svg$|favicon\\.ico$).*)",
  ],
};
