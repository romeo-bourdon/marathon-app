import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AppNav } from "@/components/ui/app-nav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { getScienceParams } from "@/db/science";
import { DEFAULT_SCIENCE_PARAMS } from "@/engine/science/params";
import { saveParamsAction } from "./actions";

export default function SettingsPage(props: PageProps<"/reglages">) {
  return (
    <Suspense fallback={null}>
      <Settings searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Settings({ searchParams }: { searchParams: PageProps<"/reglages">["searchParams"] }) {
  await connection();
  const [{ override }, sp] = await Promise.all([getScienceParams(), searchParams]);
  const error = typeof sp.erreur === "string" ? sp.erreur : null;
  return (
    <>
      <AppNav current="/donnees" />
      <main className="mx-auto flex w-full max-w-content flex-col gap-grid-gap px-page-x pt-6 pb-28 lg:pt-8 lg:pb-12">
        <div>
          <h1 className="font-display text-title-lg text-text">Réglages du moteur</h1>
          <p className="mt-1 text-body-sm text-text-muted">
            Tous les seuils et constantes sont modifiables. Écris seulement ce que tu changes : le reste garde sa valeur par défaut
            (ex. <code>{`{ "athlete": { "lthr": 172 }, "pain": { "morningOrange": 3 } }`}</code>). <Link href="/donnees" className="text-accent-ink underline">Retour aux données</Link>
          </p>
        </div>
        {error && <Chip tone="alert">{error}</Chip>}
        {sp.ok && <Chip tone="good">Réglages enregistrés</Chip>}
        <Card label="Mes changements (JSON)">
          <form action={saveParamsAction} className="flex flex-col gap-3">
            <textarea
              name="params"
              rows={12}
              spellCheck={false}
              defaultValue={JSON.stringify(override, null, 2)}
              className="w-full rounded-md border-(length:--border-hairline) border-line bg-surface-raised p-3 font-mono text-body-sm text-text"
            />
            <div className="flex gap-3">
              <Button type="submit">Enregistrer</Button>
            </div>
          </form>
        </Card>
        <Card label="Valeurs par défaut (docs/SCIENCE.md, D42)">
          <pre className="max-h-[32rem] overflow-auto rounded-md bg-surface-raised p-3 font-mono text-caption text-text-muted">
            {JSON.stringify(DEFAULT_SCIENCE_PARAMS, null, 2)}
          </pre>
        </Card>
      </main>
    </>
  );
}
