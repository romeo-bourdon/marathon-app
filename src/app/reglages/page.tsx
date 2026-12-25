import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { AppNav } from "@/components/ui/app-nav";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { getScienceParams } from "@/db/science";
import { DEFAULT_SCIENCE_PARAMS } from "@/engine/science/params";
import { TextField } from "@/components/ui/text-field";
import { saveFieldsAction, saveParamsAction } from "./actions";
import { fieldValue, SETTING_FIELDS } from "./fields";

export default function SettingsPage(props: PageProps<"/reglages">) {
  return (
    <Suspense fallback={null}>
      <Settings searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Settings({ searchParams }: { searchParams: PageProps<"/reglages">["searchParams"] }) {
  await connection();
  const [{ params, override }, sp] = await Promise.all([getScienceParams(), searchParams]);
  const error = typeof sp.erreur === "string" ? sp.erreur : null;
  return (
    <>
      <AppNav current="/donnees" />
      <main className="mx-auto flex w-full max-w-content flex-col gap-grid-gap px-page-x pt-6 pb-28 lg:pt-8 lg:pb-12">
        <div>
          <h1 className="font-display text-title-lg text-text">Réglages du moteur</h1>
          <p className="mt-1 text-body-sm text-text-muted">
            Les seuils utiles sont ci-dessous ; tous les autres se changent en mode avancé. <Link href="/donnees" className="text-accent-ink underline">Retour aux données</Link>
          </p>
        </div>
        {error && <p role="alert" className="rounded-md bg-alert-soft p-3.5 text-body-sm text-alert">{error}</p>}
        {sp.ok && <Chip tone="good">Réglages enregistrés</Chip>}
        <Card label="Réglages courants">
          <form action={saveFieldsAction} className="flex flex-col gap-5">
            <div className="grid gap-5 lg:grid-cols-2">
              {SETTING_FIELDS.map((f) => (
                <TextField key={f.path} id={f.path} name={f.path} label={f.label} hint={f.hint} inputMode="decimal" defaultValue={fieldValue(params, f)} required={!f.optional} />
              ))}
            </div>
            <div>
              <Button type="submit" block>
                Enregistrer
              </Button>
            </div>
          </form>
        </Card>
        <Card label="Mode avancé (JSON)">
          <form action={saveParamsAction} className="flex flex-col gap-3">
            <p className="text-body-sm text-text-muted">
              Écris seulement ce que tu changes, par exemple <code className="break-all">{`{ "predict": { "riegelK": 1.08 } }`}</code>.
            </p>
            <textarea
              name="params"
              rows={12}
              spellCheck={false}
              defaultValue={JSON.stringify(override, null, 2)}
              className="w-full rounded-md border-(length:--border-hairline) border-line bg-surface-raised p-3 font-mono text-body-sm text-text"
            />
            <div className="flex gap-3">
              <Button type="submit" variant="secondary">Enregistrer le JSON</Button>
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
