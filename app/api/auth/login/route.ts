import { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, createSessionToken, isAuthConfigured, validateAccessCode } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Authentification non configurée. Vérifiez les variables d’environnement serveur." },
      { status: 500 },
    );
  }

  const body = await request.json().catch(() => null) as { accessCode?: string } | null;
  const accessCode = body?.accessCode ?? "";

  if (!validateAccessCode(accessCode)) {
    return NextResponse.json({ error: "Code d’accès incorrect." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: await createSessionToken(),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 60 * 60,
  });

  return response;
}
