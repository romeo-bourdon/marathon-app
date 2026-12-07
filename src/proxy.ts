import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { autoLoginCredentials, publicSupabaseEnv } from "@/db/supabase/env";

// Proxy (ex-middleware, Next 16) : rafraîchit la session Supabase à chaque requête
// et renvoie vers /login toute page demandée sans session.
// En local avec AUTO_LOGIN=true (D26) : ouvre la session du compte local et ne montre jamais /login.

const PUBLIC_PATHS = ["/login"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, publishableKey } = publicSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // getUser() valide le jeton auprès du serveur d'authentification (pas seulement le cookie).
  let {
    data: { user },
  } = await supabase.auth.getUser();

  const auto = autoLoginCredentials();
  if (!user && auto) {
    // Les cookies de session sont posés par setAll, sur la requête (pour la page) et sur la réponse.
    ({
      data: { user },
    } = await supabase.auth.signInWithPassword(auto));
  }

  const isPublic = PUBLIC_PATHS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (auto && user && isPublic) {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    const redirect = NextResponse.redirect(home);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  if (!user && !isPublic) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  // Tout sauf les fichiers statiques, les images, le manifeste PWA (public, D35) et la tâche planifiée
  // (protégée par son propre secret, CRON_SECRET, D39).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|api/cron/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
