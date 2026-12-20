import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Checagem otimista: sem cookie de sessão, nem chega nas páginas.
// A validação real da sessão acontece no servidor em cada página/ação.
export function proxy(req: NextRequest) {
  if (!req.cookies.has("pp_session")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|api/v1|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
