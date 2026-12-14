/** Formats a decimal amount without converting the amount to a JS floating-point number. */
export function formatMoney(amount: string, currency: string, locale?: string): string {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) throw new Error("Invalid decimal amount.");

  const [, sign, integerDigits, fractionalDigits = ""] = match;
  const integerValue = BigInt(integerDigits);
  const integerFormatter = new Intl.NumberFormat(locale, {
    useGrouping: true,
    maximumFractionDigits: 0,
  });
  const currencyFormatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const groupedInteger = integerFormatter
    .formatToParts(integerValue)
    .filter((part) => part.type === "integer" || part.type === "group");
  const template = currencyFormatter.formatToParts(BigInt(sign ? "-1" : "1"));
  const exactFraction = fractionalDigits.padEnd(2, "0");

  let integerInserted = false;
  return template
    .flatMap((part) => {
      if (part.type === "integer") {
        if (integerInserted) return [];
        integerInserted = true;
        return groupedInteger;
      }
      if (part.type === "group") return [];
      if (part.type === "fraction") return [{ ...part, value: exactFraction }];
      return [part];
    })
    .map((part) => part.value)
    .join("");
}
