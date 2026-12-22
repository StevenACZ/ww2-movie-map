import enBase from "~~/i18n/locales/en.json";
import enEvents from "~~/i18n/locales/en.events.json";
import enPieces from "~~/i18n/locales/en.setpieces.json";
import esBase from "~~/i18n/locales/es.json";
import esEvents from "~~/i18n/locales/es.events.json";
import esPieces from "~~/i18n/locales/es.setpieces.json";
import { SET_PIECES } from "~~/app/globe/setpieces/catalog";
import type { Locale } from "~~/types/data";

type SceneText = Record<
  string,
  { title: string; place: string; teaser: string }
>;

const COPY = {
  en: { base: enBase, events: enEvents, pieces: enPieces },
  es: { base: esBase, events: esEvents, pieces: esPieces },
};

export function siteCopy(locale: Locale) {
  return COPY[locale];
}

export function sceneCopy(locale: Locale) {
  const { events, pieces } = COPY[locale];
  const names = events.scenes.names as Record<string, string>;
  const see = events.scenes.see as Record<string, string>;
  const text = pieces.setpieces.scenes as SceneText;
  return SET_PIECES.map((piece) => ({
    ...piece,
    title: text[piece.id]!.title,
    place: text[piece.id]!.place,
    teaser: text[piece.id]!.teaser,
    name: names[piece.id] ?? text[piece.id]!.title,
    see: see[piece.id] ?? "",
    playable: isPlayable(piece.id),
  }));
}
