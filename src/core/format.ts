export function fmt(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function fmt1(n: number): string {
  return n.toFixed(1).replace(".", ",");
}
