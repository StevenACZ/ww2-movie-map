export function regionIndex(
  places: Record<string, { includes?: string[] }>
): Map<string, string> {
  return new Map(
    Object.entries(places).flatMap(([region, place]) =>
      (place.includes ?? []).map((id): [string, string] => [id, region])
    )
  );
}

export function atPlace(
  stop: { place: string; region?: { id: string } },
  id: string
): boolean {
  return stop.place === id || stop.region?.id === id;
}
