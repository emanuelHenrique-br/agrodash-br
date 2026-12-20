// Only observed values enter these chart datasets. Missing sessions stay missing.
export function alignHistory(usd, eur, count) {
  const day = (value) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(value));
  const euros = new Map(eur.map((point) => [day(point.date), point.value]));
  return usd
    .filter((point) => euros.has(day(point.date)))
    .map((point) => ({
      date: point.date,
      usd: point.value,
      eur: euros.get(day(point.date)),
    }))
    .slice(-count);
}
export function directionCounts(points) {
  const counts = { up: 0, down: 0, flat: 0 };
  for (let i = 1; i < points.length; i++) {
    const difference = points[i].value - points[i - 1].value;
    counts[
      Math.abs(difference) < 1e-8 ? "flat" : difference > 0 ? "up" : "down"
    ]++;
  }
  return [
    { name: "Alta", value: counts.up, color: "var(--mint)" },
    { name: "Baixa", value: counts.down, color: "var(--teal)" },
    { name: "Estável", value: counts.flat, color: "var(--ice)" },
  ];
}
export function periodChange(points) {
  return points.length >= 2 && points[0].value > 0
    ? (points.at(-1).value / points[0].value - 1) * 100
    : null;
}
