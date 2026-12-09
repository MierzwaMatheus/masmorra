import { CENARIOS, type Cenario, type Tamanho } from "masmorra/v2";
import type { Lang } from "./i18n";

export type StyleId = "caderno" | "noturno";

export type StudioConfig = {
  cenario: Cenario;
  tamanho: Tamanho;
  semente: string;
  quantidade?: number;
  andares?: number;
  tema: string;
  secretas: number;
  estilo: StyleId;
  grade: boolean;
  mostrarSecretas: boolean;
  mostrarAreas: boolean;
};

const WORDS_A_PT = ["cinza", "rubro", "ouro", "musgo", "ferro", "bruma", "noite", "pedra", "cedro", "sal"];
const WORDS_B_PT = ["ambar", "corvo", "farol", "cripta", "torre", "porto", "arco", "sino", "lago", "vento"];
const WORDS_A_EN = ["grey", "crimson", "gilt", "moss", "iron", "mist", "night", "stone", "cedar", "salt"];
const WORDS_B_EN = ["amber", "raven", "beacon", "crypt", "spire", "harbor", "arch", "bell", "mire", "gale"];

const SCENARIO_ALIASES: Record<string, Cenario> = {
  dungeon: "masmorra",
  cave: "caverna",
  forest: "floresta",
  house: "casa",
  village: "vila",
  city: "cidade",
  ship: "navio",
  cemetery: "cemiterio",
  road: "estrada",
  bridge: "estrada",
  camp: "acampamento",
  ruins: "ruinas",
  temple: "templo",
  tavern: "taverna",
  tower: "torre",
  swamp: "pantano",
  coast: "costa",
  docks: "costa",
  desert: "deserto",
  oasis: "oasis",
  canyon: "desfiladeiro",
  mine: "mina",
  sewer: "esgoto",
  fort: "forte",
  fortress: "forte",
  castle: "forte",
  arena: "arena",
};

const SIZE_ALIASES: Record<string, Tamanho> = {
  small: "pequeno",
  medium: "medio",
  large: "grande",
  s: "pequeno",
  m: "medio",
  l: "grande",
};

export function randomSeed(lang: Lang): string {
  const a = lang === "en" ? WORDS_A_EN : WORDS_A_PT;
  const b = lang === "en" ? WORDS_B_EN : WORDS_B_PT;
  const w1 = a[Math.floor(Math.random() * a.length)];
  const w2 = b[Math.floor(Math.random() * b.length)];
  const num = Math.floor(Math.random() * 90) + 10;
  return `${w1}-${w2}-${num}`;
}

export function initialLang(): Lang {
  const params = new URLSearchParams(window.location.search);
  const q = params.get("lang");
  if (q === "en" || q === "pt") return q;
  return navigator.language.toLowerCase().startsWith("pt") ? "pt" : "en";
}

export function readConfigFromUrl(lang: Lang): StudioConfig {
  const params = new URLSearchParams(window.location.search);
  const rawScenario = (params.get("cenario") ?? params.get("type") ?? "").toLowerCase();
  const cenario: Cenario = CENARIOS.includes(rawScenario as Cenario)
    ? (rawScenario as Cenario)
    : (SCENARIO_ALIASES[rawScenario] ?? "navio");

  const rawSize = (params.get("tamanho") ?? params.get("size") ?? "").toLowerCase();
  const tamanho: Tamanho =
    rawSize === "pequeno" || rawSize === "medio" || rawSize === "grande"
      ? rawSize
      : (SIZE_ALIASES[rawSize] ?? "medio");

  const semente = (params.get("semente") ?? params.get("seed") ?? "").trim() || randomSeed(lang);
  const rawQty = Number(params.get("quantidade") ?? params.get("count") ?? "");
  const quantidade = Number.isInteger(rawQty) && rawQty >= 1 && rawQty <= 200 ? rawQty : undefined;
  const rawFloors = Number(params.get("andares") ?? params.get("floors") ?? "");
  const andares = Number.isInteger(rawFloors) && rawFloors >= 1 && rawFloors <= 8 ? rawFloors : undefined;
  const tema = (params.get("tema") ?? params.get("theme") ?? "").trim();
  const rawSecrets = Number(params.get("secretas") ?? params.get("secrets") ?? "0");
  const secretas = Number.isInteger(rawSecrets) && rawSecrets >= 0 && rawSecrets <= 10 ? rawSecrets : 0;
  const rawStyle = params.get("estilo") ?? params.get("style");
  const estilo: StyleId = rawStyle === "noturno" || rawStyle === "nocturnal" ? "noturno" : "caderno";
  const grade = params.get("grade") !== "0";
  const mostrarSecretas = params.get("verSecretas") === "1";
  const mostrarAreas = params.get("verAreas") === "1";

  return { cenario, tamanho, semente, quantidade, andares, tema, secretas, estilo, grade, mostrarSecretas, mostrarAreas };
}

export function writeConfigToUrl(config: StudioConfig, lang: Lang): string {
  const params = new URLSearchParams();
  params.set("cenario", config.cenario);
  params.set("tamanho", config.tamanho);
  params.set("semente", config.semente);
  if (config.quantidade !== undefined) params.set("quantidade", String(config.quantidade));
  if (config.andares !== undefined) params.set("andares", String(config.andares));
  if (config.tema.trim()) params.set("tema", config.tema.trim());
  if (config.cenario === "masmorra" && config.secretas > 0) params.set("secretas", String(config.secretas));
  if (config.estilo !== "caderno") params.set("estilo", config.estilo);
  if (!config.grade) params.set("grade", "0");
  if (config.mostrarSecretas) params.set("verSecretas", "1");
  if (config.mostrarAreas) params.set("verAreas", "1");
  params.set("lang", lang);

  const query = params.toString();
  const nextUrl = `${window.location.pathname}?${query}`;
  window.history.replaceState(null, "", nextUrl);
  return window.location.href;
}
