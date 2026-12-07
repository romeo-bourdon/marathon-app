import { describe, expect, it } from "vitest";
import {
  formatClock,
  formatDate,
  formatDateTime,
  formatDistance,
  formatDistanceParts,
  formatDurationApprox,
  formatPacePerKm,
  formatPaceRangeValue,
  formatPaceValue,
  formatWeeksDays,
  formatSignedDelta,
  formatSport,
  formatRelativeDay,
  formatDayInitial,
  formatOffPlanNote,
  formatDateRange,
  formatFeeling,
  formatWeekday,
} from "./format";

const NBSP = " ";

describe("formatPacePerKm", () => {
  it("formate une allure en min'ss /km", () => {
    expect(formatPacePerKm(330)).toBe(`5'30${NBSP}/km`);
    expect(formatPacePerKm(298)).toBe(`4'58${NBSP}/km`);
  });
  it("arrondit à la seconde sans produire 60 secondes", () => {
    expect(formatPacePerKm(359.6)).toBe(`6'00${NBSP}/km`);
  });
});

describe("formatClock", () => {
  it("affiche h:mm:ss au-delà d'une heure", () => {
    expect(formatClock(3960)).toBe("1:06:00");
    expect(formatClock(12600)).toBe("3:30:00");
  });
  it("affiche m:ss en dessous d'une heure", () => {
    expect(formatClock(2712)).toBe("45:12");
  });
});

describe("formatDurationApprox", () => {
  it("affiche ≈ h h mm", () => {
    expect(formatDurationApprox(3960)).toBe(`≈${NBSP}1${NBSP}h${NBSP}06`);
  });
  it("affiche ≈ m min en dessous d'une heure", () => {
    expect(formatDurationApprox(2700)).toBe(`≈${NBSP}45${NBSP}min`);
  });
});

describe("formatDistance", () => {
  it("convertit les mètres en km avec une virgule décimale", () => {
    expect(formatDistance(25_600)).toBe(`25,6${NBSP}km`);
    expect(formatDistance(42_195, 2)).toBe(`42,20${NBSP}km`);
    expect(formatDistance(10_000)).toBe(`10,0${NBSP}km`);
  });
});

describe("formatDistanceParts", () => {
  it("sépare la valeur et l'unité", () => {
    expect(formatDistanceParts(12_400)).toEqual({ value: "12,4", unit: "km" });
  });
});

describe("formatSignedDelta", () => {
  it("préfixe + pour un écart positif", () => {
    expect(formatSignedDelta(5)).toBe("+5");
  });
  it("utilise le vrai signe moins U+2212", () => {
    expect(formatSignedDelta(-0.6, 1)).toBe("−0,6");
    expect(formatSignedDelta(-0.6, 1)).not.toContain("-");
  });
  it("n'affiche pas de signe pour zéro, même après arrondi", () => {
    expect(formatSignedDelta(0)).toBe("0");
    expect(formatSignedDelta(-0.04, 1)).toBe("0,0");
  });
});

describe("formatDate", () => {
  it("formate une date ISO en français", () => {
    expect(formatDate("2026-11-14")).toBe("sam. 14 nov.");
    expect(formatDate("2026-11-14", "long")).toBe("samedi 14 novembre");
    expect(formatDate("2027-04-18", "full")).toBe("dim. 18 avril 2027");
  });
});

describe("formatPaceValue / formatPaceRangeValue", () => {
  it("allure sans unité, fourchette avec tiret demi-cadratin", () => {
    expect(formatPaceValue(298)).toBe("4'58");
    expect(formatPaceRangeValue({ min: 345, max: 370 })).toBe("5'45–6'10");
    expect(formatPaceRangeValue({ min: 300, max: 300 })).toBe("5'00");
  });
});

describe("formatWeeksDays", () => {
  it("accorde semaine(s) et jour(s)", () => {
    expect(formatWeeksDays(22, 1)).toBe(`22${NBSP}semaines et 1${NBSP}jour`);
    expect(formatWeeksDays(1, 0)).toBe(`1${NBSP}semaine et 0${NBSP}jour`);
    expect(formatWeeksDays(3, 4)).toBe(`3${NBSP}semaines et 4${NBSP}jours`);
  });
});

describe("formatSport (D31)", () => {
  it("traduit les sports connus, ignore le suffixe de version, « Autre » sinon", () => {
    expect(formatSport("running")).toBe("Course");
    expect(formatSport("treadmill_running")).toBe("Tapis");
    expect(formatSport("soccer")).toBe("Football");
    expect(formatSport("stand_up_paddleboarding_v2")).toBe("Paddle");
    expect(formatSport("cycling")).toBe("Vélo");
    expect(formatSport("yoga")).toBe("Autre");
  });
});

describe("Aujourd'hui : jour relatif, initiale, hors plan", () => {
  it("formatRelativeDay", () => {
    expect(formatRelativeDay("2026-11-19", "2026-11-18")).toBe("Demain · jeudi 19 novembre");
    expect(formatRelativeDay("2026-11-18", "2026-11-18")).toBe("Aujourd'hui · mercredi 18 novembre");
    expect(formatRelativeDay("2026-11-22", "2026-11-18")).toBe("Dimanche 22 novembre");
  });
  it("formatDayInitial", () => {
    expect(formatDayInitial("2026-11-14")).toBe("S");
    expect(formatDayInitial("2026-11-16")).toBe("L");
  });
  it("formatOffPlanNote", () => {
    expect(formatOffPlanNote([])).toBeUndefined();
    expect(formatOffPlanNote([{ sport: "cycling", distanceKm: 25 }])).toBe("+ 1 activité hors plan (vélo, 25,0\u00a0km), non comptée.");
    expect(formatOffPlanNote([{ sport: "cycling", distanceKm: 25 }, { sport: "walking", distanceKm: 5.1 }])).toBe(
      "+ 2 activités hors plan (vélo, 25,0\u00a0km ; marche, 5,1\u00a0km), non comptées.",
    );
  });
});

describe("formatDateRange", () => {
  it("même mois ou deux mois", () => {
    expect(formatDateRange("2026-11-09", "2026-11-15")).toBe("9–15 nov.");
    expect(formatDateRange("2026-09-28", "2026-10-04")).toBe("28 sept.–4 oct.");
  });
});

describe("formatFeeling", () => {
  it("mot du ressenti", () => {
    expect(formatFeeling(4)).toBe("Bien");
    expect(formatFeeling(9)).toBe("");
  });
});

describe("formatWeekday", () => {
  it("jour court", () => {
    expect(formatWeekday("2026-11-17")).toBe("mar.");
  });
});

describe("formatDateTime", () => {
  it("affiche l'heure de Paris (hiver UTC+1, été UTC+2)", () => {
    expect(formatDateTime("2026-12-07T05:00:00Z")).toBe("lun. 7 déc. à 06:00");
    expect(formatDateTime("2026-07-08T05:30:00Z")).toBe("mer. 8 juil. à 07:30");
  });
});
