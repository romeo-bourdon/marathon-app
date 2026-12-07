// Sorties enregistrées au téléphone (D32, D36), préparées par le QG depuis Strava.
// Importé comme module : le fichier est inclus dans le déploiement Vercel (la synchro en ligne le lit).
import type { PhoneRunFile } from "@/connectors/phone-import";
import data from "../../data/imports/strava-phone-runs.json" with { type: "json" };

export const PHONE_RUNS_PATH = "data/imports/strava-phone-runs.json";
export const phoneRunFile = data as PhoneRunFile;
